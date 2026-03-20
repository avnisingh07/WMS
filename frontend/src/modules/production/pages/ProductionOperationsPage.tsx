import { useCallback, useEffect, useState, useRef } from "react";
import { QrCode, Fingerprint, Activity, Clock } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { useNavigate } from "react-router-dom";

import {
  checkProductionFMSHealth,
  sendProductionActionToFMS,
  saveProductionTaskResponse,
  createProductionTask,  
  fetchTransportTaskDetail,
} from "../api/production.api";
import { cancelFmsTask } from "@/lib/fmsCancel";

import { StatCard } from "@/components/dashboard/StatCard";
import { CameraFeed } from "@/components/dashboard/CameraFeed";
import { ControlPanel } from "@/components/dashboard/ControlPanel";
import { ScanLogTable, ScanEntry } from "@/components/dashboard/ScanLogTable";

type ActionStatus = "idle" | "sending" | "sent" | "error";

type FMSResponsePayload = {
  task_id: string;
  station: string;
  robotName: string;
  robotId: string;
  status: string;
  message?: string;
};

const ROBOT_ID = "2";
const CANCEL_POLL_INTERVAL_MS = 2000;
const CANCEL_POLL_MAX_ATTEMPTS = 15;
const TASK_POLL_INTERVAL_MS = 2000;

type CancelVerification = {
  state: "idle" | "checking" | "confirmed" | "failed";
  status?: string | null;
  updatedAt?: string | null;
  message?: string | null;
};

type ActiveTaskStatus = {
  taskId?: string | null;
  status?: string | null;
  phase?: string | null;
  progress?: number | null;
  updatedAt?: string | null;
  isActive?: boolean;
};

const generateId = () => {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return uuidv4();
};

const firstNonEmpty = (...values: unknown[]): string | undefined => {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return undefined;
};

const normalizeFmsResponse = (raw: any) => {
  const nested = raw && typeof raw === "object" && raw.data && typeof raw.data === "object" ? raw.data : {};
  const robotSource = raw?.robot ?? nested?.robot ?? raw?.robotInfo ?? nested?.robotInfo ?? raw?.robot_info ?? nested?.robot_info;
  const robotObj = robotSource && typeof robotSource === "object" ? robotSource : null;
  const robotScalar =
    (typeof robotSource === "string" || typeof robotSource === "number") ? robotSource : undefined;

  return {
    robotName:
      firstNonEmpty(
        raw?.robotName,
        raw?.robot_name,
        nested?.robotName,
        nested?.robot_name,
        robotObj?.name,
        robotObj?.robotName,
        robotObj?.robot_name
      ) || "UNKNOWN",
    robotId:
      firstNonEmpty(
        raw?.robotId,
        raw?.robot_id,
        nested?.robotId,
        nested?.robot_id,
        robotObj?.id,
        robotObj?.robotId,
        robotObj?.robot_id,
        robotScalar
      ) || "UNKNOWN",
    status:
      firstNonEmpty(raw?.status, raw?.task_status, raw?.state, nested?.status, nested?.task_status, nested?.state) ||
      "PENDING",
    message:
      firstNonEmpty(raw?.message, raw?.detail, nested?.message, nested?.detail) || "",
  };
};

const extractFmsTaskId = (raw: any) =>
  firstNonEmpty(raw?.taskId, raw?.task_id, raw?.data?.taskId, raw?.data?.task_id);

const ProductionOperationsPage = () => {
  const navigate = useNavigate();
  const [isScanning, setIsScanning] = useState(false);
  const [scans, setScans] = useState<ScanEntry[]>([]);
  const [sessionStart, setSessionStart] = useState<Date | null>(null);
  const [uptime, setUptime] = useState("00:00:00");

  const [selectedPickStation, setSelectedPickStation] = useState<string | null>(null);
  const [selectedDropStation, setSelectedDropStation] = useState<string | null>(null);
  const [lastScan, setLastScan] = useState<{ type: ScanEntry["type"]; data: string } | undefined>();
  const [actionStatus, setActionStatus] = useState<ActionStatus>("idle");
  const [cancelStatus, setCancelStatus] = useState<ActionStatus>("idle");
  const [fmsStatus, setFmsStatus] = useState<"online" | "offline">("offline");
  const [lastFmsResponse, setLastFmsResponse] = useState<FMSResponsePayload | null>(null);
  const [lastFmsTaskId, setLastFmsTaskId] = useState<string | null>(null);
  const [cancelVerification, setCancelVerification] = useState<CancelVerification>({ state: "idle" });
  const [activeTaskStatus, setActiveTaskStatus] = useState<ActiveTaskStatus>({});
  const cancelPollerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const taskPollerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const uniqueCodes = new Set(scans.filter((s) => s.type === "QR").map((s) => s.data)).size;

  const formatUptime = useCallback((startTime: Date) => {
    const diff = Date.now() - startTime.getTime();
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }, []);

  useEffect(() => {
    if (!sessionStart || !isScanning) return;
    const i = setInterval(() => setUptime(formatUptime(sessionStart)), 1000);
    return () => clearInterval(i);
  }, [sessionStart, isScanning, formatUptime]);

  useEffect(() => {
    const interval = setInterval(async () => {
      const status = await checkProductionFMSHealth();
      setFmsStatus(status);
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    return () => {
      if (cancelPollerRef.current) clearInterval(cancelPollerRef.current);
      if (taskPollerRef.current) clearInterval(taskPollerRef.current);
    };
  }, []);

  const formatCancelUpdatedAt = (value?: string | null) => {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  };

  const formatTaskUpdatedAt = (value?: string | null) => {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  };

  const isStoppedStatus = (status?: string | null) => {
    const s = (status ?? "").toUpperCase();
    return ["CANCELLED", "CANCELED", "FAILED", "COMPLETED", "ABORTED", "STOPPED"].includes(s);
  };

  const isTerminalStatus = (status?: string | null) => {
    const s = (status ?? "").toUpperCase();
    return ["CANCELLED", "CANCELED", "FAILED", "COMPLETED", "ABORTED", "STOPPED"].includes(s);
  };

  const startTaskMonitoring = (taskId: string) => {
    if (!taskId) return;
    if (taskPollerRef.current) clearInterval(taskPollerRef.current);

    const poll = async () => {
      try {
        const detail = await fetchTransportTaskDetail(taskId);
        const status = detail?.status ?? null;
        const updatedAt = detail?.updated_at ?? detail?.synced_at ?? detail?.fms_completed_at ?? null;
        const isActive = !isTerminalStatus(status);

        setActiveTaskStatus({
          taskId,
          status,
          phase: detail?.current_phase ?? null,
          progress: typeof detail?.progress === "number" ? detail.progress : null,
          updatedAt: formatTaskUpdatedAt(updatedAt),
          isActive,
        });

        if (!isActive && taskPollerRef.current) {
          clearInterval(taskPollerRef.current);
          taskPollerRef.current = null;
        }
      } catch {
        setActiveTaskStatus((prev) => ({
          ...prev,
          taskId,
          isActive: true,
        }));
      }
    };

    poll();
    taskPollerRef.current = setInterval(poll, TASK_POLL_INTERVAL_MS);
  };

  const startCancelVerification = (taskId: string) => {
    if (!taskId) return;
    if (cancelPollerRef.current) clearInterval(cancelPollerRef.current);

    let attempts = 0;
    const poll = async () => {
      attempts += 1;
      try {
        const detail = await fetchTransportTaskDetail(taskId);
        const status = detail?.status ?? null;
        const updatedAt = detail?.updated_at ?? detail?.synced_at ?? detail?.fms_completed_at ?? null;

        if (isStoppedStatus(status)) {
          setCancelVerification({
            state: "confirmed",
            status,
            updatedAt: formatCancelUpdatedAt(updatedAt),
            message: "Stop confirmed by transport status",
          });
          if (cancelPollerRef.current) clearInterval(cancelPollerRef.current);
          return;
        }

        if (attempts >= CANCEL_POLL_MAX_ATTEMPTS) {
          setCancelVerification({
            state: "failed",
            status,
            updatedAt: formatCancelUpdatedAt(updatedAt),
            message: "No stop confirmation yet",
          });
          if (cancelPollerRef.current) clearInterval(cancelPollerRef.current);
          return;
        }

        setCancelVerification({
          state: "checking",
          status,
          updatedAt: formatCancelUpdatedAt(updatedAt),
          message: "Waiting for transport status update",
        });
      } catch (err: any) {
        const message = String(err?.message || "");
        if (message.toLowerCase().includes("not found") && attempts < CANCEL_POLL_MAX_ATTEMPTS) {
          setCancelVerification({
            state: "checking",
            message: "Waiting for transport task to appear",
          });
          return;
        }

        setCancelVerification({
          state: "failed",
          message: err?.message || "Unable to verify stop status",
        });
        if (cancelPollerRef.current) clearInterval(cancelPollerRef.current);
      }
    };

    setCancelVerification({ state: "checking", message: "Waiting for transport status update" });
    poll();
    cancelPollerRef.current = setInterval(poll, CANCEL_POLL_INTERVAL_MS);
  };

  const handleLocalScan = useCallback((data: string) => {
    const scan: ScanEntry = { id: generateId(), timestamp: new Date(), type: "QR", data };
    setScans((prev) => [scan, ...prev]);
    setLastScan({ type: scan.type, data: scan.data });
    setActionStatus("idle");
  }, []);

  const handleStart = async () => {
    setIsScanning(true);
    setSessionStart(new Date());
  };

  const handleStop = async () => {
    setIsScanning(false);
  };

  const handleReset = () => {
    setIsScanning(false);
    setScans([]);
    setSessionStart(null);
    setUptime("00:00:00");
    setLastScan(undefined);
    setSelectedPickStation(null);
    setSelectedDropStation(null);
    setActionStatus("idle");
    setCancelStatus("idle");
    setLastFmsTaskId(null);
    setCancelVerification({ state: "idle" });
    setActiveTaskStatus({});
    if (taskPollerRef.current) clearInterval(taskPollerRef.current);
  };

  const handleSendAction = async () => {
    if (!selectedPickStation || !selectedDropStation) return;

    const taskId = generateId();
    const stationLabel = `${selectedPickStation} -> ${selectedDropStation}`;

    try {
      setActionStatus("sending");
      setCancelStatus("idle");
      setLastFmsTaskId(null);
      setCancelVerification({ state: "idle" });
      setActiveTaskStatus({});

      await createProductionTask({
        task_id: taskId,
        action: "MOVE",
        target: { pickStationId: selectedPickStation, dropStationId: selectedDropStation },
        priority: 1,
      });

      const fmsResponse = await sendProductionActionToFMS({
        task_id: taskId,
        action: "MOVE",
        target: { pickStationId: selectedPickStation, dropStationId: selectedDropStation },
        priority: 1,
      });

      const normalized = normalizeFmsResponse(fmsResponse);
      const fmsTaskId = extractFmsTaskId(fmsResponse);

      const responsePayload: FMSResponsePayload = {
        task_id: taskId,
        station: stationLabel,
        robotName: normalized.robotName,
        robotId: normalized.robotId,
        status: normalized.status,
        message: normalized.message,
      };

      if (fmsTaskId) {
        setLastFmsTaskId(fmsTaskId);
        setCancelVerification({ state: "idle" });
        startTaskMonitoring(fmsTaskId);
      }

      await saveProductionTaskResponse(responsePayload).catch(() => undefined);
      setLastFmsResponse(responsePayload);
      setScans((prev) => [
        { id: generateId(), timestamp: new Date(), type: "DISPATCH", data: stationLabel },
        ...prev,
      ]);

      setActionStatus("sent");
      setTimeout(() => setActionStatus("idle"), 1500);
    } catch (err: any) {
      const failedPayload: FMSResponsePayload = {
        task_id: taskId,
        station: stationLabel,
        robotName: "UNKNOWN",
        robotId: "UNKNOWN",
        status: "ERROR",
        message: err?.message || "Dispatch failed",
      };

      setLastFmsResponse(failedPayload);
      await saveProductionTaskResponse(failedPayload).catch(() => undefined);
      setActionStatus("error");
    }
  };

  const cancelTaskId = lastFmsTaskId || activeTaskStatus.taskId || null;

  const handleCancelTask = async () => {
    if (!cancelTaskId) return;

    try {
      setCancelStatus("sending");

      const resolvedRobotId =
        lastFmsResponse?.robotId && lastFmsResponse.robotId !== "UNKNOWN"
          ? lastFmsResponse.robotId
          : ROBOT_ID;

      const cancelResponse = await cancelFmsTask({
        fmsTaskId: cancelTaskId,
        robotId: resolvedRobotId,
      });

      const cancelData = (cancelResponse as any)?.data ?? cancelResponse;

      const responsePayload: FMSResponsePayload = {
        task_id: lastFmsResponse?.task_id || cancelTaskId,
        station: lastFmsResponse?.station || "-",
        robotName: lastFmsResponse?.robotName || "UNKNOWN",
        robotId:
          typeof cancelData?.robotId === "string" || typeof cancelData?.robotId === "number"
            ? String(cancelData.robotId)
            : lastFmsResponse?.robotId || ROBOT_ID,
        status: cancelData?.status || "CANCELLED",
        message:
          cancelData?.errorMessage ||
          cancelData?.statusDescription ||
          cancelResponse?.message ||
          "Task cancelled",
      };

      await saveProductionTaskResponse(responsePayload).catch(() => undefined);
      setLastFmsResponse(responsePayload);
      setCancelStatus("sent");
      setTimeout(() => setCancelStatus("idle"), 1500);
      startCancelVerification(cancelTaskId);
    } catch (err: any) {
      setLastFmsResponse({
        task_id: lastFmsResponse?.task_id || cancelTaskId,
        station: lastFmsResponse?.station || "-",
        robotName: lastFmsResponse?.robotName || "UNKNOWN",
        robotId: lastFmsResponse?.robotId || ROBOT_ID,
        status: "ERROR",
        message: err?.message || "Cancel failed",
      });
      setCancelStatus("error");
      setCancelVerification({
        state: "failed",
        message: err?.message || "Cancel failed",
      });
    }
  };
  return (
    <div className="bg-background">
      <main className="w-full px-3 py-4 sm:px-4 sm:py-6 lg:px-6 lg:py-8">
        <div className="mb-6 grid gap-3 sm:mb-8 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Scans" value={scans.filter((scan) => scan.type === "QR").length} icon={<QrCode />} />
          <StatCard title="Unique Codes" value={uniqueCodes} icon={<Fingerprint />} />
          <StatCard title="System Status" value={isScanning ? "Running" : "Stopped"} icon={<Activity />} />
          <StatCard title="Session Uptime" value={uptime} icon={<Clock />} />
        </div>

        <div className="grid gap-4 lg:grid-cols-3 lg:gap-8">
          <div className="lg:col-span-2">
            <CameraFeed isScanning={isScanning} lastScan={lastScan} onScanResult={handleLocalScan} />
          </div>

          <ControlPanel
            isScanning={isScanning}
            fmsStatus={fmsStatus}
            actionStatus={actionStatus}
            cancelStatus={cancelStatus}
            canCancel={Boolean(cancelTaskId)}
            cancelTarget={{
              fmsTaskId: cancelTaskId,
              robotId:
                lastFmsResponse?.robotId && lastFmsResponse.robotId !== "UNKNOWN"
                  ? lastFmsResponse.robotId
                  : ROBOT_ID,
            }}
            cancelVerification={cancelVerification}
            activeTask={activeTaskStatus}
            operationMode="production"
            selectedStation={null}
            selectedPickStation={selectedPickStation}
            selectedDropStation={selectedDropStation}
            lastFmsResponse={lastFmsResponse}
            onStart={handleStart}
            onStop={handleStop}
            onReset={handleReset}
            onSendAction={handleSendAction}
            onCancelTask={handleCancelTask}
            onOperationModeChange={(mode) => navigate(mode === "test" ? "/test" : "/production")}
            onStationChange={() => undefined}
            onPickStationChange={setSelectedPickStation}
            onDropStationChange={setSelectedDropStation}
            showModeSwitch={false}
          />
        </div>

        <div className="mt-6 sm:mt-8">
          <ScanLogTable scans={scans} />
        </div>
      </main>
    </div>
  );
};

export default ProductionOperationsPage;
