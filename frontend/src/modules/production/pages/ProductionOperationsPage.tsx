import { useCallback, useEffect, useState } from "react";
import { QrCode, Fingerprint, Activity, Clock } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { useNavigate } from "react-router-dom";

import {
  checkProductionFMSHealth,
  sendProductionActionToFMS,
  saveProductionTaskResponse,
  createProductionTask,
} from "../api/production.api";

import { cancelFmsTask } from "@/lib/fmsCancel";
import { useTaskStore } from "@/store/taskStore";

import { StatCard } from "@/components/dashboard/StatCard";
import { CameraFeed } from "@/components/dashboard/CameraFeed";
import { ControlPanel } from "@/components/dashboard/ControlPanel";
import { ScanLogTable, ScanEntry } from "@/components/dashboard/ScanLogTable";

type FMSResponsePayload = {
  task_id: string;
  station: string;
  robotName: string;
  robotId: string;
  status: string;
  message?: string;
};

const ROBOT_ID = "2";

const generateId = () => {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return uuidv4();
};

const ProductionOperationsPage = () => {
  const navigate = useNavigate();

  // ✅ Local UI-only state (kept)
  const [isScanning, setIsScanning] = useState(false);
  const [scans, setScans] = useState<ScanEntry[]>([]);
  const [sessionStart, setSessionStart] = useState<Date | null>(null);
  const [uptime, setUptime] = useState("00:00:00");
  const [lastScan, setLastScan] = useState<{ type: ScanEntry["type"]; data: string } | undefined>();
  const [fmsStatus, setFmsStatus] = useState<"online" | "offline">("offline");

  // ✅ Zustand store (ALL control panel state)
  const {
    pickStation,
    dropStation,
    setPickStation,
    setDropStation,

    activeTask,
    lastFmsResponse,
    lastFmsTaskId,
    cancelVerification,

    actionStatus,
    cancelStatus,

    setLastFmsResponse,
    setLastFmsTaskId,
    setCancelVerification,
    setActionStatus,
    setCancelStatus,

    startTaskMonitoring,
    startCancelVerification,
    resetTask,
  } = useTaskStore();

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

  // =========================
  // Handlers
  // =========================

  const handleLocalScan = useCallback((data: string) => {
    const scan: ScanEntry = { id: generateId(), timestamp: new Date(), type: "QR", data };
    setScans((prev) => [scan, ...prev]);
    setLastScan({ type: scan.type, data: scan.data });
    setActionStatus("idle");
  }, [setActionStatus]);

  const handleStart = () => {
    setIsScanning(true);
    setSessionStart(new Date());
  };

  const handleStop = () => {
    setIsScanning(false);
  };

  const handleReset = () => {
    setIsScanning(false);
    setScans([]);
    setSessionStart(null);
    setUptime("00:00:00");
    setLastScan(undefined);

    resetTask();
  };

  const handleSendAction = async () => {
    if (!pickStation || !dropStation) return;

    const taskId = generateId();
    const stationLabel = `${pickStation} -> ${dropStation}`;

    try {
      setActionStatus("sending");
      setCancelStatus("idle");
      setLastFmsTaskId(null);
      setCancelVerification({ state: "idle" });

      await createProductionTask({
        task_id: taskId,
        action: "MOVE",
        target: { pickStationId: pickStation, dropStationId: dropStation },
        priority: 1,
      });

      const fmsResponse = await sendProductionActionToFMS({
        task_id: taskId,
        action: "MOVE",
        target: { pickStationId: pickStation, dropStationId: dropStation },
        priority: 1,
      });

      const fmsTaskId =
        fmsResponse?.taskId ||
        fmsResponse?.task_id ||
        fmsResponse?.data?.taskId;

      const responsePayload: FMSResponsePayload = {
        task_id: taskId,
        station: stationLabel,
        robotName: fmsResponse?.robotName || "UNKNOWN",
        robotId: fmsResponse?.robotId || "UNKNOWN",
        status: fmsResponse?.status || "PENDING",
        message: fmsResponse?.message || "",
      };

      if (fmsTaskId) {
        setLastFmsTaskId(fmsTaskId);
        useTaskStore.getState().startTaskMonitoring(fmsTaskId);
      }

      await saveProductionTaskResponse(responsePayload).catch(() => {});
      setLastFmsResponse(responsePayload);

      setScans((prev) => [
        { id: generateId(), timestamp: new Date(), type: "DISPATCH", data: stationLabel },
        ...prev,
      ]);

      setActionStatus("sent");
      setTimeout(() => setActionStatus("idle"), 1500);

    } catch (err: any) {
      setLastFmsResponse({
        task_id: taskId,
        station: stationLabel,
        robotName: "UNKNOWN",
        robotId: "UNKNOWN",
        status: "ERROR",
        message: err?.message || "Dispatch failed",
      });

      setActionStatus("error");
    }
  };

  const cancelTaskId = lastFmsTaskId || activeTask?.taskId || null;

  const handleCancelTask = async () => {
    if (!cancelTaskId) return;

    try {
      setCancelStatus("sending");

      const cancelResponse = await cancelFmsTask({
        fmsTaskId: cancelTaskId,
        robotId: lastFmsResponse?.robotId || ROBOT_ID,
      });

      const cancelData = (cancelResponse as any)?.data ?? cancelResponse;

      const responsePayload: FMSResponsePayload = {
        task_id: lastFmsResponse?.task_id || cancelTaskId,
        station: lastFmsResponse?.station || "-",
        robotName: lastFmsResponse?.robotName || "UNKNOWN",
        robotId: lastFmsResponse?.robotId || ROBOT_ID,
        status: "CANCELLED",
        message:
          cancelData?.errorMessage ||
          cancelData?.statusDescription ||
          cancelResponse?.message ||
          "Task cancelled",
      };

      await saveProductionTaskResponse(responsePayload).catch(() => {});


      setLastFmsResponse(responsePayload);
      setCancelStatus("sent");

      setTimeout(() => setCancelStatus("idle"), 1500);

      useTaskStore.getState().startCancelVerification(cancelTaskId);

    } catch (err: any) {
      setCancelStatus("error");

      setCancelVerification({
        state: "failed",
        message: err?.message || "Cancel failed",
      });
    }
  };

  // =========================
  // UI
  // =========================

  return (
    <div className="bg-background">
      <main className="w-full px-3 py-4 sm:px-4 sm:py-6 lg:px-6 lg:py-8">

        <div className="mb-6 grid gap-3 sm:mb-8 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Scans" value={scans.filter((s) => s.type === "QR").length} icon={<QrCode />} />
          <StatCard title="Unique Codes" value={uniqueCodes} icon={<Fingerprint />} />
          <StatCard title="System Status" value={isScanning ? "Running" : "Stopped"} icon={<Activity />} />
          <StatCard title="Session Uptime" value={uptime} icon={<Clock />} />
        </div>

        <div className="grid gap-4 lg:grid-cols-3 lg:gap-8">

          <div className="lg:col-span-2">
            <CameraFeed
              isScanning={isScanning}
              lastScan={lastScan}
              onScanResult={handleLocalScan}
            />
          </div>

          <ControlPanel
            isScanning={isScanning}
            fmsStatus={fmsStatus}
            actionStatus={actionStatus}
            cancelStatus={cancelStatus}
            canCancel={Boolean(cancelTaskId)}
            cancelTarget={{
              fmsTaskId: cancelTaskId,
              robotId: lastFmsResponse?.robotId || ROBOT_ID,
            }}
            cancelVerification={cancelVerification}
            activeTask={activeTask}
            operationMode="production"
            selectedStation={null}
            selectedPickStation={pickStation}
            selectedDropStation={dropStation}
            lastFmsResponse={lastFmsResponse}
            onStart={handleStart}
            onStop={handleStop}
            onReset={handleReset}
            onSendAction={handleSendAction}
            onCancelTask={handleCancelTask}
            onOperationModeChange={(mode) =>
              navigate(mode === "test" ? "/test" : "/production")
            }
            onStationChange={() => {}}
            onPickStationChange={setPickStation}
            onDropStationChange={setDropStation}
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