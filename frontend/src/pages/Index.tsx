import { useState, useEffect, useCallback } from "react";
import { QrCode, Fingerprint, Activity, Clock } from "lucide-react";

import {
  startScanning,
  stopScanning,
  sendActionToFMS,
  checkFMSHealth,
  WMSTaskPayload,
  createTaskInWMS,
} from "@/lib/api";

import { connectWebSocket } from "@/lib/ws";
import { buildTaskFromQR } from "@/lib/qrTaskBuilder";

import { StatCard } from "@/components/dashboard/StatCard";
import { CameraFeed } from "@/components/dashboard/CameraFeed";
import { ControlPanel } from "@/components/dashboard/ControlPanel";
import { ScanLogTable, ScanEntry } from "@/components/dashboard/ScanLogTable";

type ActionStatus = "idle" | "sending" | "sent" | "error";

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

  /* -------------------- WEBSOCKET SCANS -------------------- */
  useEffect(() => {
    if (!isScanning) return;

    const ws = connectWebSocket((msg) => {
      if (msg.event !== "scan") return;

      const scan: ScanEntry = {
        id: crypto.randomUUID(),
        timestamp: new Date(msg.data.timestamp * 1000),
        type: msg.data.type,
        data: msg.data.data,
      };

      setScans((prev) => [scan, ...prev]);
      setLastScan({ type: scan.type, data: scan.data });

      // QR → create task + DB log
      if (scan.type === "QR") {
        const task = buildTaskFromQR(scan.data);
        if (!task) return;

        // ✅ async work isolated correctly
        (async () => {
          try {
            await createTaskInWMS({ ...task, source: "QR" });

            setPendingTask(task);
            setSelectedStation(task.target.stationId);
            setActionStatus("idle");
          } catch (err) {
            console.error("QR task creation failed:", err);
            setActionStatus("error");
          }
        })();
      }
    });

    return () => ws.close();
  }, [isScanning]);

  /* -------------------- CONTROLS -------------------- */
  const handleStart = async () => {
    await startScanning();
    setIsScanning(true);
    setSessionStart(new Date());
  };

  const handleStop = async () => {
    await stopScanning();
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

  try {
    await createTaskInWMS({ ...task, source: "MANUAL" });

    // ✅ UI log (IMMEDIATE, just like QR)
    setScans((prev) => [
      {
        id: crypto.randomUUID(),
        timestamp: new Date(),
        type: "DISPATCH",
        data: stationId,
      },
      ...prev,
    ]);

    setPendingTask(task);
    setActionStatus("idle");
  } catch (err) {
    console.error("Manual task creation failed:", err);
    setActionStatus("error");
  }
};


  /* -------------------- SEND ACTION -------------------- */
  const handleSendAction = async () => 
  {
    if (!pendingTask) 
    {
      console.warn("No task to send");
      return;
    }

    try 
    {
      // 🔴 RESET STATE FIRST
      setActionStatus("sending");

      console.log("➡️ Sending payload to FMS:", pendingTask);

      await sendActionToFMS(pendingTask);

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
      setActionStatus("error");
    }
  };


  /* -------------------- UI -------------------- */
  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      <main className="container mx-auto px-4 md:px-6 py-6 md:py-8 space-y-6 md:space-y-8">
        {/* Page Header */}
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            Monitor and manage your warehouse operations in real-time
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard 
            title="Total Scans" 
            value={scans.length} 
            icon={<QrCode />}
            variant={scans.length > 0 ? "success" : "default"}
          />
          <StatCard 
            title="Unique Codes" 
            value={uniqueCodes} 
            icon={<Fingerprint />}
            variant={uniqueCodes > 0 ? "success" : "default"}
          />
          <StatCard
            title="System Status"
            value={isScanning ? "Running" : "Stopped"}
            icon={<Activity />}
            variant={isScanning ? "success" : "default"}
          />
          <StatCard 
            title="Session Uptime" 
            value={uptime} 
            icon={<Clock />}
            variant={isScanning ? "success" : "default"}
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <CameraFeed isScanning={isScanning} lastScan={lastScan} />
          </div>

          <div className="space-y-6">
            <ControlPanel
              isScanning={isScanning}
              fmsStatus={fmsStatus}
              actionStatus={actionStatus}
              selectedStation={selectedStation}
              onStationChange={handleStationChange}
              onStart={handleStart}
              onStop={handleStop}
              onReset={handleReset}
              onSendAction={handleSendAction}
            />
          </div>
        </div>

        {/* Scan Log Table */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Scan Log</h2>
              <p className="text-sm text-muted-foreground">
                Recent scanning activity and dispatch records
              </p>
            </div>
          </div>
          <ScanLogTable scans={scans} />
        </div>
      </main>
    </div>
  );
};

export default Index;
