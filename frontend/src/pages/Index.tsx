import { useState, useEffect, useCallback } from "react";
import { QrCode, Fingerprint, Activity, Clock } from "lucide-react";

import { startScanning, stopScanning } from "@/lib/api";
import { connectWebSocket } from "@/lib/ws";

import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { CameraFeed, ActionStatus } from "@/components/dashboard/CameraFeed";
import { ControlPanel } from "@/components/dashboard/ControlPanel";
import { ScanLogTable, ScanEntry } from "@/components/dashboard/ScanLogTable";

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

  /* -------------------- WEBSOCKET -------------------- */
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
      setActionStatus("ready");

      setTimeout(() => {
        setLastScan(undefined);
        setActionStatus("idle");
      }, 4000);
    });

    return () => ws.close();
  }, [isScanning]);

  /* -------------------- CONTROLS -------------------- */
  const handleStart = async () => {
    try {
      console.log("▶ Start scanning clicked");
      await startScanning();
      setIsScanning(true);
      setSessionStart(new Date());
    } catch (err) {
      console.error("❌ Start scanning failed", err);
    }
  };

  const handleStop = async () => {
    try {
      console.log("⏹ Stop scanning clicked");
      await stopScanning();
      setIsScanning(false);
    } catch (err) {
      console.error("❌ Stop scanning failed", err);
    }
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
    setActionStatus("sending");

    // (API call already wired on backend)
    setTimeout(() => {
      setActionStatus("sent");
    }, 800);
  };

  /* -------------------- UI -------------------- */
  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader />

      <main className="container mx-auto px-6 py-8">
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Scans" value={scans.length} icon={<QrCode />} />
          <StatCard
            title="Unique Codes"
            value={uniqueCodes}
            icon={<Fingerprint />}
            variant="warning"
          />
          <StatCard
            title="System Status"
            value={isScanning ? "Running" : "Stopped"}
            icon={<Activity />}
            variant={isScanning ? "success" : "destructive"}
          />
          <StatCard title="Session Uptime" value={uptime} icon={<Clock />} />
        </div>

        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <CameraFeed
              isScanning={isScanning}
              lastScan={lastScan}
              actionStatus={actionStatus}
              onSendAction={handleSendAction}
            />
          </div>

          <ControlPanel
            isScanning={isScanning}
            onStart={handleStart}
            onStop={handleStop}
            onReset={handleReset}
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
