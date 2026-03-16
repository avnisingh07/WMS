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

const generateId = () => {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return uuidv4();
};

const firstNonEmpty = (...values: unknown[]): string | undefined => {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return undefined;
};

const normalizeFmsResponse = (raw: any) => {
  const nested = raw && typeof raw === "object" && raw.data && typeof raw.data === "object" ? raw.data : {};

  return {
    robotName:
      firstNonEmpty(raw?.robotName, raw?.robot_name, raw?.robot, nested?.robotName, nested?.robot_name, nested?.robot) ||
      "UNKNOWN",
    robotId:
      firstNonEmpty(raw?.robotId, raw?.robot_id, nested?.robotId, nested?.robot_id) ||
      "UNKNOWN",
    status:
      firstNonEmpty(raw?.status, raw?.task_status, raw?.state, nested?.status, nested?.task_status, nested?.state) ||
      "PENDING",
    message:
      firstNonEmpty(raw?.message, raw?.detail, nested?.message, nested?.detail) || "",
  };
};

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
  const [fmsStatus, setFmsStatus] = useState<"online" | "offline">("offline");
  const [lastFmsResponse, setLastFmsResponse] = useState<FMSResponsePayload | null>(null);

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
  };

  const handleSendAction = async () => {
  if (!selectedPickStation || !selectedDropStation) return;

  const taskId = generateId();
  const stationLabel = `${selectedPickStation} -> ${selectedDropStation}`;

  try {
    setActionStatus("sending");

    // ✅ ADD THIS — create the DB row first
    await createProductionTask({
      task_id: taskId,
      action: "MOVE",
      target: { pickStationId: selectedPickStation, dropStationId: selectedDropStation },
      priority: 1,
    });

    // Now execute — linkFmsTaskId will find the row above
    const fmsResponse = await sendProductionActionToFMS({
      task_id: taskId,
      action: "MOVE",
      target: { pickStationId: selectedPickStation, dropStationId: selectedDropStation },
      priority: 1,
    });

    const normalized = normalizeFmsResponse(fmsResponse);

    const responsePayload: FMSResponsePayload = {
      task_id: taskId,
      station: stationLabel,
      robotName: normalized.robotName,
      robotId: normalized.robotId,
      status: normalized.status,
      message: normalized.message,
    };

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
            operationMode="production"
            selectedStation={null}
            selectedPickStation={selectedPickStation}
            selectedDropStation={selectedDropStation}
            lastFmsResponse={lastFmsResponse}
            onStart={handleStart}
            onStop={handleStop}
            onReset={handleReset}
            onSendAction={handleSendAction}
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
