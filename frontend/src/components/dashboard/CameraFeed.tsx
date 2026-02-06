import { Video, Scan, Focus, Send } from "lucide-react";
import { Video, Scan, Focus, Send } from "lucide-react";
import { cn } from "@/lib/utils";

export type ActionStatus = "idle" | "ready" | "sending" | "sent";

export type ActionStatus = "idle" | "ready" | "sending" | "sent";

interface CameraFeedProps {
  isScanning: boolean;
  lastScan?: {
    type: string;
    data: string;
  };
}

export const CameraFeed = ({
  isScanning,
  lastScan,
}: CameraFeedProps) => {
export const CameraFeed = ({
  isScanning,
  lastScan,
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
      <div className="camera-feed relative overflow-hidden rounded-xl">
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
        {/* Focus Overlay */}
        {isScanning && (
          <>
            <div className="scan-target absolute left-1/2 top-1/2 h-32 w-32 -translate-x-1/2 -translate-y-1/2" />
            <Focus className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 text-primary opacity-50" />
            <Focus className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 text-primary opacity-50" />
          </>
        )}

        {/* Timestamp */}
        <div className="absolute bottom-2 right-3 font-mono text-xs text-muted-foreground">
        <div className="absolute bottom-2 right-3 font-mono text-xs text-muted-foreground">
          {new Date().toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
};
