import { Video, Scan, Focus, Send } from "lucide-react";
import { cn } from "@/lib/utils";

export type ActionStatus = "idle" | "ready" | "sending" | "sent";

interface CameraFeedProps {
  isScanning: boolean;
  lastScan?: {
    type: string;
    data: string;
  };
  actionStatus: ActionStatus;
  onSendAction: () => void;
}

export const CameraFeed = ({
  isScanning,
  lastScan,
  actionStatus,
  onSendAction,
}: CameraFeedProps) => {
  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Video className="h-5 w-5 text-primary" />
          <h2 className="font-semibold uppercase tracking-wider">
            Live Camera Feed
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div
            className={cn(
              "h-2 w-2 rounded-full transition-colors",
              isScanning ? "bg-success animate-pulse" : "bg-muted-foreground"
            )}
          />
          <span className="font-mono text-xs text-muted-foreground">
            {isScanning ? "SCANNING" : "STANDBY"}
          </span>
        </div>
      </div>

      {/* Camera Container */}
      <div className="camera-feed relative overflow-hidden rounded-lg">
        {/* ================= MJPEG STREAM (ALWAYS ON) ================= */}
        <img
          src="http://localhost:8000/video_feed"
          alt="Live camera feed"
          className="absolute inset-0 h-full w-full object-cover"
        />

        {/* Idle overlay (camera ON but scanning OFF) */}
        {!isScanning && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-sm text-white">
            Camera idle
          </div>
        )}

        {/* Focus Overlay */}
        {isScanning && (
          <>
            <div className="scan-target absolute left-1/2 top-1/2 h-32 w-32 -translate-x-1/2 -translate-y-1/2" />
            <Focus className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 text-primary opacity-50" />
          </>
        )}

        {/* Last Scan + Send Action */}
        {lastScan && (
          <div className="absolute bottom-6 left-1/2 w-[92%] -translate-x-1/2 rounded-lg border border-success/30 bg-black/65 p-4 backdrop-blur">
            <div className="mb-3 flex items-center gap-2 text-success">
              <Scan className="h-4 w-4" />
              <span className="font-mono text-sm break-all">
                {lastScan.type}: {lastScan.data}
              </span>
            </div>

            <button
              onClick={onSendAction}
              disabled={actionStatus !== "ready"}
              className={cn(
                "flex w-full items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition",
                actionStatus === "ready" &&
                  "bg-success text-black hover:bg-success/90",
                actionStatus === "sending" &&
                  "cursor-not-allowed bg-muted text-muted-foreground",
                actionStatus === "sent" &&
                  "cursor-not-allowed bg-primary text-white"
              )}
            >
              <Send className="h-4 w-4" />
              {actionStatus === "ready" && "Send Action"}
              {actionStatus === "sending" && "Sending…"}
              {actionStatus === "sent" && "Action Sent"}
            </button>
          </div>
        )}

        {/* Timestamp */}
        <div className="absolute bottom-2 right-3 font-mono text-xs text-muted-foreground">
          {new Date().toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
};
