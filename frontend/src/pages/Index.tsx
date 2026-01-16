import { useState, useEffect, useCallback } from "react";
import { QrCode, Fingerprint, Activity, Clock } from "lucide-react";

import { startScanning, stopScanning } from "@/lib/api";
import { connectWebSocket } from "@/lib/ws";

import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { CameraFeed } from "@/components/dashboard/CameraFeed";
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

    const interval = setInterval(() => {
      setUptime(formatUptime(sessionStart));
    }, 1000);

    return () => clearInterval(interval);
  }, [sessionStart, isScanning, formatUptime]);

  /* -------------------- WEBSOCKET LIVE SCANS -------------------- */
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

      setScans((prev) => [scan, ...prev].slice(0, 100));
      setLastScan({ type: scan.type, data: scan.data });

      // Auto-clear last scan overlay
      setTimeout(() => setLastScan(undefined), 2000);
    });

    return () => ws.close();
  }, [isScanning]);

  /* -------------------- CONTROLS -------------------- */
  const handleStart = async () => {
    try {
      await startScanning();
      setIsScanning(true);
      setSessionStart(new Date());
    } catch (err) {
      console.error("Failed to start scanning", err);
    }
  };

  const handleStop = async () => {
    try {
      await stopScanning();
      setIsScanning(false);
    } catch (err) {
      console.error("Failed to stop scanning", err);
    }
  };

  const handleReset = () => {
    setIsScanning(false);
    setScans([]);
    setSessionStart(null);
    setUptime("00:00:00");
    setLastScan(undefined);
  };

  /* -------------------- UI -------------------- */
  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader />

      <main className="container mx-auto px-6 py-8">
        {/* STATS */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Scans"
            value={scans.length}
            icon={<QrCode />}
            subtitle="This session"
          />
          <StatCard
            title="Unique Codes"
            value={uniqueCodes}
            icon={<Fingerprint />}
            variant="warning"
            subtitle="Distinct identifiers"
          />
          <StatCard
            title="System Status"
            value={isScanning ? "Running" : "Stopped"}
            icon={<Activity />}
            variant={isScanning ? "success" : "destructive"}
            subtitle={isScanning ? "Actively scanning" : "Idle"}
          />
          <StatCard
            title="Session Uptime"
            value={uptime}
            icon={<Clock />}
            subtitle="HH:MM:SS"
          />
        </div>

        {/* MAIN GRID */}
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <CameraFeed isScanning={isScanning} lastScan={lastScan} />
          </div>

          <ControlPanel
            isScanning={isScanning}
            onStart={handleStart}
            onStop={handleStop}
            onReset={handleReset}
          />
        </div>

        {/* SCAN LOG */}
        <div className="mt-8">
          <ScanLogTable scans={scans} />
        </div>
      </main>
    </div>
  );
};

export default Index;
