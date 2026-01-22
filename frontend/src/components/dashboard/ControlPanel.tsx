import { Play, Square, RotateCcw, Settings, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ActionStatus = "idle" | "sending" | "sent" | "error";

interface ControlPanelProps {
  isScanning: boolean;
  fmsStatus: "online" | "offline";
  actionStatus: ActionStatus;
  onStart: () => void;
  onStop: () => void;
  onReset: () => void;
  onSendAction: () => void;
}

export const ControlPanel = ({
  isScanning,
  fmsStatus,
  actionStatus,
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
      <div className="rounded-lg border border-border bg-card p-6 space-y-6">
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

        {/* SEND ACTION (STABLE POSITION) */}
        <Button
          onClick={onSendAction}
          disabled={fmsStatus !== "online" || actionStatus === "sending"}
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
