import { Play, Square, RotateCcw, Settings, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { sendActionToFMS } from "@/lib/api";
import { stat } from "fs";

export type ActionStatus = "idle" | "sending" | "sent" | "error";

interface ControlPanelProps {
  isScanning: boolean;
  fmsStatus: "online" | "offline";
  actionStatus: ActionStatus;

  selectedStation: string | null;

  onStart: () => void;
  onStop: () => void;
  onReset: () => void;
  onSendAction: () => void;
  scans: any[];
}

export const ControlPanel = ({
  isScanning,
  fmsStatus,
  actionStatus,

  selectedStation,
  onStart,
  onStop,
  onReset,
  onSendAction,
  scans

}: ControlPanelProps) => {
  const [StationID, setStationID] = useState<string>("");
  const handleSendAction = async (stationId) => {

    try {

      console.log("Sending payload to FMS:", stationId);

      const taskId = crypto.randomUUID();
      const payload = {
        task_id: taskId,
        action: "MOVE",
        target: {
          stationId: stationId,
        },
        priority: 1,
      };

      const fmsResponse = await sendActionToFMS(payload);
      console.log("FMS response:", fmsResponse);

      // Map FMS response to the WMS format
      const wmsResponsePayload = {
        task_id: taskId,
        station: stationId,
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
          response: wmsResponsePayload
        }),
      });

      if (!saveResponse.ok) {
        const errorData = await saveResponse.json();
        console.error("Failed to save response:", errorData);
      } else {
        console.log("Response saved successfully");
      }
      // onSendAction();


    } catch (err) {
      console.error("Dispatch failed:", err);

    }
  };
  useEffect(() => {
    if (!scans.length) return;

    const latest = scans[scans.length - 1];

    let data;

    if (typeof latest.data === "string") {
      try {
        data = JSON.parse(latest.data);
      } catch {
        console.warn("Fixing malformed JSON...");

        try {
          data = Function(`return (${latest.data})`)();
        } catch {
          console.error("Unrecoverable payload:", latest.data);
          return;
        }
      }
    } else {
      data = latest.data;
    }

    console.log("Final data:", data.stationId);
    if (data && data.stationId) {
      setStationID(data.stationId);
    }

  }, [scans]);

  return (


    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="font-semibold uppercase tracking-wider">
          Control Panel
        </h2>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-foreground"
        >
          <Settings className="h-4 w-4" />
        </Button>
      </div>

      {/* Panel Body */}
      <div className="rounded-lg border border-border bg-card p-6 space-y-6 overflow-visible relative">

        {/* Start / Stop / Reset */}
        <div className="flex flex-col gap-4 sm:flex-row">
          <Button
            onClick={onStart}
            disabled={isScanning}
            variant="outline"
            className={cn(
              "flex-1 gap-2",
              !isScanning && "border-success text-success"
            )}
          >
            <Play className="h-5 w-5" />
            Start
          </Button>

          <Button
            onClick={onStop}
            disabled={!isScanning}
            variant="outline"
            className={cn(
              "flex-1 gap-2",
              isScanning && "border-destructive text-destructive"
            )}
          >
            <Square className="h-5 w-5" />
            Stop
          </Button>

          <Button
            onClick={onReset}
            variant="outline"
            className="flex-1 gap-2 text-muted-foreground hover:text-warning"
          >
            <RotateCcw className="h-5 w-5" />
            Reset
          </Button>
        </div>

        {/* FMS STATUS */}
        <div className="flex items-center justify-between rounded-md border p-3 text-sm">
          <span className="font-medium">FMS Status</span>
          <span
            className={cn(
              "font-mono",
              fmsStatus === "online" ? "text-green-600" : "text-red-600"
            )}
          >
            {fmsStatus.toUpperCase()}
          </span>
        </div>

        {/* STATION SELECTOR */}
        <div className="space-y-2">
          <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Target Station
          </label>

          <select
            value={StationID}
            onChange={(e) => setStationID(e.target.value)}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="" disabled>
              Select Station
            </option>

            {Array.from({ length: 10 }, (_, i) => {
              const stationId = `ST${String(i + 1).padStart(2, "0")}`;
              return (
                <option key={stationId} value={stationId}>
                  {stationId}
                </option>
              );
            })}
          </select>
        </div>

        {/* SEND ACTION */}
        {(console.log("Scans in ControlPanel:", scans), scans.length > 0)}
        <Button
          onClick={() => handleSendAction(StationID)}
          disabled={
            fmsStatus !== "online" ||
            actionStatus === "sending" ||
            (!StationID && actionStatus !== "error")
          }
          className={cn(
            "w-full gap-2",
            actionStatus === "sent" && "bg-success text-black",
            actionStatus === "error" && "bg-destructive"
          )}
        >
          <Send className="h-4 w-4" />
          {actionStatus === "idle" && "Send Action"}
          {actionStatus === "sending" && "Sending..."}
          {actionStatus === "sent" && "Action Sent"}
          {actionStatus === "error" && "Retry"}
        </Button>

        {/* Status bar */}
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "h-1 flex-1 rounded-full transition-all",
              isScanning
                ? "bg-gradient-to-r from-success via-primary to-success animate-pulse"
                : "bg-muted"
            )}
          />
          <span className="font-mono text-xs uppercase text-muted-foreground">
            {isScanning ? "Active" : "Idle"}
          </span>
        </div>
      </div>
    </div>
  );
};