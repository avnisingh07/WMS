import { useState, useEffect, useCallback } from "react";
import { QrCode, Fingerprint, Activity, Clock } from "lucide-react";

import {
  startScanning,
  stopScanning,
  sendActionToFMS,
  checkFMSHealth,
} from "@/lib/api";
import { connectWebSocket } from "@/lib/ws";

import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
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

  const [lastScan, setLastScan] =
    useState<{ type: string; data: string } | undefined>();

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
    setActionStatus("idle");
  };

  const handleSendAction = async () => {
  if (!lastScan) return;

  try {
    setActionStatus("sending");

    // Example parsing logic (demo-level)
    const taskPayload = {
      task_id: `T-${Date.now()}`,
      action: "MOVE_TO",
      target: lastScan.data, // 🔥 USE QR DATA HERE
      priority: 2,
    };

    await sendActionToFMS(taskPayload);

    setActionStatus("sent");
  } catch (e) {
    console.error("Send action failed", e);
    setActionStatus("error");
  }
};


  /* -------------------- UI -------------------- */
  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader />

      <main className="container mx-auto px-6 py-8">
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
            />
          </div>

          <ControlPanel
            isScanning={isScanning}
            fmsStatus={fmsStatus}
            actionStatus={actionStatus}
            onStart={handleStart}
            onStop={handleStop}
            onReset={handleReset}
            onSendAction={handleSendAction}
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
