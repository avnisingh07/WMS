import { useState, useEffect, useCallback } from "react";
import { QrCode, Fingerprint, Activity, Clock } from "lucide-react";
import { v4 as uuidv4 } from "uuid";

import {
  sendActionToFMS,
  sendProductionActionToFMS,
  checkFMSHealth,
  WMSTaskPayload,
  WMSProductionTaskPayload,
  createTaskInWMS,
} from "@/lib/api";

import { buildTaskFromQR } from "@/lib/qrTaskBuilder";

import { StatCard } from "@/components/dashboard/StatCard";
import { CameraFeed } from "@/components/dashboard/CameraFeed";
import { ControlPanel, OperationMode } from "@/components/dashboard/ControlPanel";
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

const Index = () => {
  /* -------------------- STATE -------------------- */
  const [isScanning, setIsScanning] = useState(false);
  const [scans, setScans] = useState<ScanEntry[]>([]);
  const [sessionStart, setSessionStart] = useState<Date | null>(null);
  const [uptime, setUptime] = useState("00:00:00");

  const [selectedStation, setSelectedStation] = useState<string | null>(null);
  const [operationMode, setOperationMode] = useState<OperationMode>("test");
  const [selectedPickStation, setSelectedPickStation] = useState<string | null>(null);
  const [selectedDropStation, setSelectedDropStation] = useState<string | null>(null);
  const [pendingTask, setPendingTask] = useState<WMSTaskPayload | null>(null);
  

  const [lastScan, setLastScan] =
    useState<{ type: ScanEntry["type"]; data: string } | undefined>();

  const [actionStatus, setActionStatus] =
    useState<ActionStatus>("idle");

  const [fmsStatus, setFmsStatus] =
    useState<"online" | "offline">("offline");

  const [lastFmsResponse, setLastFmsResponse] =
    useState<FMSResponsePayload | null>(null);

  const uniqueCodes = new Set(scans.filter(s => s.type === "QR").map(s => s.data)).size;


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
        id: generateId(),
        timestamp: new Date(),
        type: "QR",
        data,
      };

      setScans((prev) => [scan, ...prev]);
      setLastScan({ type: scan.type, data: scan.data });

      const task = buildTaskFromQR(data);
      if (!task) return;

      if (operationMode === "test") {
        setPendingTask(task);
        setSelectedStation(task.target.stationId);
      }
      setActionStatus("idle");
    },
    [operationMode]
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
    setOperationMode("test");
    setSelectedStation(null);
    setSelectedPickStation(null);
    setSelectedDropStation(null);
    setActionStatus("idle");
  };

  const buildTask = (stationId: string): WMSTaskPayload => ({
    task_id: generateId(),
    action: "MOVE",
    target: { stationId },
    priority: 1,
  });

  const handleOperationModeChange = (mode: OperationMode) => {
    setOperationMode(mode);
    setActionStatus("idle");

    if (mode === "test") {
      if (selectedStation) {
        setPendingTask(buildTask(selectedStation));
      } else {
        setPendingTask(null);
      }
      return;
    }

    if (selectedPickStation && selectedDropStation) {
      // Keep a pending task for UI parity; production dispatch builds a dedicated 2-station payload.
      setPendingTask(buildTask(selectedDropStation));
    } else {
      setPendingTask(null);
    }
  };

  /* -------------------- MANUAL STATION SELECT -------------------- */
  const handleStationChange = (stationId: string) => {
    setSelectedStation(stationId);
    if (operationMode === "test") {
      setPendingTask(buildTask(stationId));
    }
    setActionStatus("idle");
  };

  const handlePickStationChange = (stationId: string) => {
    setSelectedPickStation(stationId);
    if (operationMode === "production") {
      if (stationId && selectedDropStation) {
        setPendingTask(buildTask(selectedDropStation));
      } else {
        setPendingTask(null);
      }
    }
    setActionStatus("idle");
  };

  const handleDropStationChange = (stationId: string) => {
    setSelectedDropStation(stationId);
    if (operationMode === "production") {
      if (selectedPickStation && stationId) {
        setPendingTask(buildTask(stationId));
      } else {
        setPendingTask(null);
      }
    }
    setActionStatus("idle");
  };


  /* -------------------- SEND ACTION -------------------- */
  const handleSendAction = async () => {
    const isProduction = operationMode === "production";

    if (!isProduction && !pendingTask) {
      console.warn("No task to send");
      return;
    }

    if (isProduction && (!selectedPickStation || !selectedDropStation)) {
      console.warn("Pick and drop stations are required for production mode");
      return;
    }

    const testTaskToSend: WMSTaskPayload | null = !isProduction && pendingTask
      ? {
          ...pendingTask,
          task_id: generateId(),
        }
      : null;

    const productionTaskToSend: WMSProductionTaskPayload | null =
      isProduction && selectedPickStation && selectedDropStation
        ? {
            task_id: generateId(),
            action: "MOVE",
            target: {
              pickStationId: selectedPickStation,
              dropStationId: selectedDropStation,
            },
            priority: 1,
          }
        : null;

    const stationLabel = isProduction && selectedPickStation && selectedDropStation
      ? `${selectedPickStation} -> ${selectedDropStation}`
      : testTaskToSend?.target.stationId || "UNKNOWN";

    const taskId = productionTaskToSend?.task_id || testTaskToSend?.task_id || generateId();

    try {
      setActionStatus("sending");
      if (testTaskToSend) {
        setPendingTask(testTaskToSend);
      }

      let uiResponsePayload: FMSResponsePayload;

      if (productionTaskToSend) {
        console.log("➡️ Creating production task in WMS:", productionTaskToSend);
        await sendProductionActionToFMS(productionTaskToSend);

        uiResponsePayload = {
          task_id: taskId,
          station: stationLabel,
          robotName: "N/A",
          robotId: "N/A",
          status: "CREATED",
          message: "Production task created",
        };
      } else {
        console.log("➡️ Sending test payload to FMS via WMS backend:", testTaskToSend);
        const fmsResponse = await sendActionToFMS(testTaskToSend as WMSTaskPayload);
        console.log("FMS response:", fmsResponse);

        const wmsResponsePayload: FMSResponsePayload = {
          task_id: taskId,
          station: stationLabel,
          robotName: fmsResponse?.robotName || "UNKNOWN",
          robotId: fmsResponse?.robotId || "UNKNOWN",
          status: fmsResponse?.status || "PENDING",
          message: fmsResponse?.message || "",
        };

        const saveResponse = await fetch("http://10.74.77.26:8000/api/wms/response", {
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

        uiResponsePayload = wmsResponsePayload;
      }

      setLastFmsResponse(uiResponsePayload);

      setScans((prev) => [
        {
          id: generateId(),
          timestamp: new Date(),
          type: "DISPATCH",
          data: stationLabel,
        },
        ...prev,
      ]);

      setActionStatus("sent");

      setTimeout(() => {
        setActionStatus("idle");
      }, 1500);
    } catch (err) {
      console.error("Dispatch failed:", err);
      setLastFmsResponse({
        task_id: taskId,
        station: stationLabel,
        robotName: "UNKNOWN",
        robotId: "UNKNOWN",
        status: "ERROR",
        message: err instanceof Error ? err.message : "Dispatch failed",
      });
      setActionStatus("error");
    }
  };


  /* -------------------- UI -------------------- */
  return (
    <div className="min-h-screen bg-background">
      <main className="w-full px-6 py-8">
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Scans" value={scans.filter(scan => scan.type === "QR").length} icon={<QrCode />} />
          <StatCard title="Unique Codes" value={uniqueCodes}  icon={<Fingerprint />} />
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
            operationMode={operationMode}
            selectedStation={selectedStation}
            selectedPickStation={selectedPickStation}
            selectedDropStation={selectedDropStation}
            lastFmsResponse={lastFmsResponse}
            onStart={handleStart}
            onStop={handleStop}
            onReset={handleReset}
            onSendAction={handleSendAction}
            onOperationModeChange={handleOperationModeChange}
            onStationChange={handleStationChange}
            onPickStationChange={handlePickStationChange}
            onDropStationChange={handleDropStationChange}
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
