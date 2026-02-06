import { Play, Square, RotateCcw, Settings, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ActionStatus = "idle" | "sending" | "sent" | "error";

interface ControlPanelProps {
  isScanning: boolean;
  fmsStatus: "online" | "offline";
  actionStatus: ActionStatus;

  selectedStation: string | null;
  onStationChange: (stationId: string) => void;

  onStart: () => void;
  onStop: () => void;
  onReset: () => void;
  onSendAction: () => void;
}

export const ControlPanel = ({
  isScanning,
  fmsStatus,
  actionStatus,

  selectedStation,
  onStationChange,

  onStart,
  onStop,
  onReset,
  onSendAction,
}: ControlPanelProps) => {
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
      <div className="rounded-xl border border-border/50 bg-card/80 backdrop-blur-sm p-6 space-y-6 overflow-visible relative shadow-lg">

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
        <div className="flex items-center justify-between rounded-lg border border-border/50 bg-muted/30 p-3 text-sm">
          <span className="font-medium text-foreground">FMS Status</span>
          <div className="flex items-center gap-2">
            <div
              className={cn(
                "h-2 w-2 rounded-full",
                fmsStatus === "online" ? "bg-success animate-pulse" : "bg-destructive"
              )}
            />
            <span
              className={cn(
                "font-mono font-semibold",
                fmsStatus === "online" ? "text-success" : "text-destructive"
              )}
            >
              {fmsStatus.toUpperCase()}
            </span>
          </div>
        </div>

        {/* STATION SELECTOR */}
        <div className="space-y-2">
          <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Target Station
          </label>

          <select
            value={selectedStation ?? ""}
            onChange={(e) => {
              e.preventDefault();
              // onStationChange(e.target.value)}
          }}
            className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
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
        <Button
          onClick={onSendAction}
          disabled={
            fmsStatus !== "online" ||
            actionStatus === "sending" ||
            (!selectedStation && actionStatus !== "error")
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
