import { useState, useEffect, useCallback } from "react";
import { QrCode, Fingerprint, Activity, Clock } from "lucide-react";

import {
  sendActionToFMS,
  checkFMSHealth,
  WMSTaskPayload,
  createTaskInWMS,
} from "@/lib/api";

import { buildTaskFromQR } from "@/lib/qrTaskBuilder";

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

const Index = () => {
  /* -------------------- STATE -------------------- */
  const [isScanning, setIsScanning] = useState(false);
  const [scans, setScans] = useState<ScanEntry[]>([]);
  const [sessionStart, setSessionStart] = useState<Date | null>(null);
  const [uptime, setUptime] = useState("00:00:00");

  const [selectedStation, setSelectedStation] = useState<string | null>(null);
  const [pendingTask, setPendingTask] = useState<WMSTaskPayload | null>(null);

  const [lastScan, setLastScan] =
    useState<{ type: ScanEntry["type"]; data: string } | undefined>();

  const [actionStatus, setActionStatus] =
    useState<ActionStatus>("idle");

  const [fmsStatus, setFmsStatus] =
    useState<"online" | "offline">("offline");

  const [lastFmsResponse, setLastFmsResponse] =
    useState<FMSResponsePayload | null>(null);

  const uniqueCodes = new Set(scans.map((s) => s.data)).size;

  /* -------------------- UPTIME -------------------- */
  const formatUptime = useCallback((startTime: Date) => {
    const diff = Date.now() - startTime.getTime();
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return `${h.toString().padStart(2, "0")}:${m
      .toString()
      .padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }, []);

  useEffect(() => {
    if (!sessionStart || !isScanning) return;

    const i = setInterval(() => {
      setUptime(formatUptime(sessionStart));
    }, 1000);

    return () => clearInterval(i);
  }, [sessionStart, isScanning, formatUptime]);

  /* -------------------- FMS HEALTH -------------------- */
  useEffect(() => {
    const interval = setInterval(async () => {
      const status = await checkFMSHealth();
      setFmsStatus(status);
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  /* -------------------- LOCAL QR SCANS -------------------- */
  const handleLocalScan = useCallback(
    (data: string) => {
      const scan: ScanEntry = {
        id: crypto.randomUUID(),
        timestamp: new Date(),
        type: "QR",
        data,
      };

      setScans((prev) => [scan, ...prev]);
      setLastScan({ type: scan.type, data: scan.data });

      const task = buildTaskFromQR(data);
      if (!task) return;

      setPendingTask(task);
      setSelectedStation(task.target.stationId);
      setActionStatus("idle");
    },
    [buildTaskFromQR]
  );

  /* -------------------- CONTROLS -------------------- */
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

    setPendingTask(null);
    setSelectedStation(null);
    setActionStatus("idle");
  };

  /* -------------------- MANUAL STATION SELECT -------------------- */
  const handleStationChange = async (stationId: string) => {
    setSelectedStation(stationId);

    const task: WMSTaskPayload = {
      task_id: `T-${Date.now()}`,
      action: "MOVE",
      target: { stationId },
      priority: 1,
    };

    setPendingTask(task);
    setActionStatus("idle");
  };


  /* -------------------- SEND ACTION -------------------- */
  const handleSendAction = async () => {
  if (!pendingTask) {
    console.warn("No task to send");
    return;
  }

  try {
    // 🔴 RESET STATE FIRST
    setActionStatus("sending");

    console.log("➡️ Sending payload to FMS:", pendingTask);

    const fmsResponse = await sendActionToFMS(pendingTask);
    console.log("FMS response:", fmsResponse);

    const wmsResponsePayload: FMSResponsePayload = {
      task_id: pendingTask.task_id,
      station: pendingTask.target.stationId,
      robotName: fmsResponse?.robotName || "UNKNOWN",
      robotId: fmsResponse?.robotId || "UNKNOWN",
      status: fmsResponse?.status || "PENDING",
      message: fmsResponse?.message || "",
    };

    const saveResponse = await fetch("http://localhost:8000/api/wms/response", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        response: wmsResponsePayload,
      }),
    });

    if (!saveResponse.ok) {
      const errorData = await saveResponse.json();
      console.error("Failed to save response:", errorData);
    } else {
      console.log("Response saved successfully");
    }

    setLastFmsResponse(wmsResponsePayload);

    setScans((prev) => [
      {
        id: crypto.randomUUID(),
        timestamp: new Date(),
        type: "DISPATCH",
        data: pendingTask.target.stationId,
      },
      ...prev,
    ]);

    setActionStatus("sent");

    setTimeout(() => {
      setPendingTask(null);
      setSelectedStation(null);
      setActionStatus("idle");
    }, 1500);
  } catch (err) {
    console.error("Dispatch failed:", err);
    if (pendingTask) {
      setLastFmsResponse({
        task_id: pendingTask.task_id,
        station: pendingTask.target.stationId,
        robotName: "UNKNOWN",
        robotId: "UNKNOWN",
        status: "ERROR",
        message: err instanceof Error ? err.message : "Dispatch failed",
      });
    }
    setActionStatus("error");
  }
};


  /* -------------------- UI -------------------- */
  return (
    <div className="min-h-screen bg-background">
      <main className="w-full px-6 py-8">
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Scans" value={scans.length} icon={<QrCode />} />
          <StatCard title="Unique Codes" value={uniqueCodes} icon={<Fingerprint />} />
          <StatCard
            title="System Status"
            value={isScanning ? "Running" : "Stopped"}
            icon={<Activity />}
          />
          <StatCard title="Session Uptime" value={uptime} icon={<Clock />} />
        </div>

        <div className="grid gap-8 lg:grid-cols-3">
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
            selectedStation={selectedStation}
            lastFmsResponse={lastFmsResponse}
            onStart={handleStart}
            onStop={handleStop}
            onReset={handleReset}
            onSendAction={handleSendAction}
            onStationChange={handleStationChange}
            scans={scans}
          />
        </div>

        <div className="mt-8">
          <ScanLogTable scans={scans} />
        </div>
      </main>
    </div>
  );
};

export default Index;
