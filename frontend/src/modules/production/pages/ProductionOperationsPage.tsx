import { useCallback, useEffect, useState, useRef } from "react";
import { QrCode, Fingerprint, Activity, Clock } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { useTaskStore } from "@/store/taskStore";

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

const ROBOT_ID = "2";
const TASK_POLL_INTERVAL_MS = 2000;
const CANCEL_POLL_INTERVAL_MS = 2000;
const CANCEL_POLL_MAX_ATTEMPTS = 15;

const generateId = () => {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return uuidv4();
};

const ProductionOperationsPage = () => {
  const {
    pickStation,
    dropStation,
    activeTask,
    lastFmsResponse,
    lastFmsTaskId,
    cancelVerification,

    setPickStation,
    setDropStation,
    setActiveTask,
    setLastFmsResponse,
    setLastFmsTaskId,
    setCancelVerification,
    resetTask,
  } = useTaskStore();

  const [isScanning, setIsScanning] = useState(false);
  const [scans, setScans] = useState<ScanEntry[]>([]);
  const [sessionStart, setSessionStart] = useState<Date | null>(null);
  const [uptime, setUptime] = useState("00:00:00");
  const [lastScan, setLastScan] = useState<{ type: ScanEntry["type"]; data: string }>();
  const [actionStatus, setActionStatus] = useState<ActionStatus>("idle");
  const [cancelStatus, setCancelStatus] = useState<ActionStatus>("idle");
  const [fmsStatus, setFmsStatus] = useState<"online" | "offline">("offline");

  const taskPollerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelPollerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const uniqueCodes = new Set(scans.filter((s) => s.type === "QR").map((s) => s.data)).size;

  const formatUptime = useCallback((startTime: Date) => {
    const diff = Date.now() - startTime.getTime();
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s
      .toString()
      .padStart(2, "0")}`;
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

  // 🔹 Task monitoring
  const startTaskMonitoring = (taskId: string) => {
    if (taskPollerRef.current) clearInterval(taskPollerRef.current);

    const poll = async () => {
      try {
        const detail = await fetchTransportTaskDetail(taskId);
        const status = detail?.status ?? null;
        const isActive = !["COMPLETED", "FAILED", "CANCELLED"].includes(
          (status ?? "").toUpperCase()
        );

        setActiveTask({
          taskId,
          status,
          phase: detail?.current_phase ?? null,
          progress: detail?.progress ?? null,
          updatedAt: new Date().toISOString(),
          isActive,
        });

        if (!isActive && taskPollerRef.current) {
          clearInterval(taskPollerRef.current);
        }
      } catch {}
    };

    poll();
    taskPollerRef.current = setInterval(poll, TASK_POLL_INTERVAL_MS);
  };

  // 🔹 Cancel verification
  const startCancelVerification = (taskId: string) => {
    let attempts = 0;

    const poll = async () => {
      attempts++;

      try {
        const detail = await fetchTransportTaskDetail(taskId);
        const status = detail?.status ?? null;

        if (["CANCELLED", "FAILED", "STOPPED"].includes((status ?? "").toUpperCase())) {
          setCancelVerification({
            state: "confirmed",
            status,
            updatedAt: new Date().toISOString(),
            message: "Stop confirmed",
          });
          clearInterval(cancelPollerRef.current!);
          return;
        }

        if (attempts >= CANCEL_POLL_MAX_ATTEMPTS) {
          setCancelVerification({
            state: "failed",
            message: "No confirmation",
          });
          clearInterval(cancelPollerRef.current!);
          return;
        }

        setCancelVerification({ state: "checking" });
      } catch {}
    };

    setCancelVerification({ state: "checking" });
    poll();
    cancelPollerRef.current = setInterval(poll, CANCEL_POLL_INTERVAL_MS);
  };

  const handleSendAction = async () => {
    if (!pickStation || !dropStation) return;

    const taskId = generateId();

    try {
      setActionStatus("sending");

      await createProductionTask({
        task_id: taskId,
        action: "MOVE",
        target: { pickStationId: pickStation, dropStationId: dropStation },
        priority: 1,
      });

      const response = await sendProductionActionToFMS({
        task_id: taskId,
        action: "MOVE",
        target: { pickStationId: pickStation, dropStationId: dropStation },
        priority: 1,
      });

      const fmsTaskId = response?.task_id;

      setLastFmsResponse(response);

      if (fmsTaskId) {
        setLastFmsTaskId(fmsTaskId);

        setActiveTask({
          taskId: fmsTaskId,
          status: "CREATED",
          isActive: true,
          progress: 0,
          updatedAt: new Date().toISOString(),
        });

        startTaskMonitoring(fmsTaskId);
      }

      setActionStatus("sent");
      setTimeout(() => setActionStatus("idle"), 1500);
    } catch {
      setActionStatus("error");
    }
  };

  const cancelTaskId = lastFmsTaskId || activeTask?.taskId;

  const handleCancelTask = async () => {
    if (!cancelTaskId) return;

    try {
      setCancelStatus("sending");

      await cancelFmsTask({
        fmsTaskId: cancelTaskId,
        robotId: ROBOT_ID,
      });

      setCancelStatus("sent");
      startCancelVerification(cancelTaskId);
    } catch {
      setCancelStatus("error");
      setCancelVerification({ state: "failed" });
    }
  };

  return (
    <div className="bg-background">
      <main className="w-full px-4 py-6">
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard title="Total Scans" value={scans.length} icon={<QrCode />} />
          <StatCard title="Unique Codes" value={uniqueCodes} icon={<Fingerprint />} />
          <StatCard title="System Status" value={isScanning ? "Running" : "Stopped"} icon={<Activity />} />
          <StatCard title="Uptime" value={uptime} icon={<Clock />} />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <CameraFeed isScanning={isScanning} lastScan={lastScan} />
            </div>

          <ControlPanel
            isScanning={isScanning}
            fmsStatus={fmsStatus}
            actionStatus={actionStatus}
            cancelStatus={cancelStatus}
            canCancel={Boolean(cancelTaskId)}
            cancelTarget={{ fmsTaskId: cancelTaskId, robotId: ROBOT_ID }}
            cancelVerification={cancelVerification}
            activeTask={activeTask}
            operationMode="production"
            selectedStation={null}
            selectedPickStation={pickStation}
            selectedDropStation={dropStation}
            lastFmsResponse={lastFmsResponse}
            onStart={() => setIsScanning(true)}
            onStop={() => setIsScanning(false)}
            onReset={() => {
              resetTask();
              setScans([]);
            }}
            onSendAction={handleSendAction}
            onCancelTask={handleCancelTask}
            onOperationModeChange={() => {}}
            onStationChange={() => {}}
            onPickStationChange={setPickStation}
            onDropStationChange={setDropStation}
            showModeSwitch={false}
          />
        </div>

        <div className="mt-6">
          <ScanLogTable scans={scans} />
        </div>
      </main>
    </div>
  );
};

export default ProductionOperationsPage;