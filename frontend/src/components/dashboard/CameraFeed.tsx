import { Video, Scan, Focus } from "lucide-react";
import { cn } from "@/lib/utils";

interface CameraFeedProps {
  isScanning: boolean;
  lastScan?: {
    type: string;
    data: string;
  };
}

export const CameraFeed = ({ isScanning, lastScan }: CameraFeedProps) => {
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
              "h-2 w-2 rounded-full transition-colors duration-300",
              isScanning ? "bg-success status-pulse" : "bg-muted-foreground"
            )}
          />
          <span className="font-mono text-xs text-muted-foreground">
            {isScanning ? "SCANNING" : "STANDBY"}
          </span>
        </div>
      </div>

      {/* Camera Container */}
      <div className={cn("camera-feed relative overflow-hidden", isScanning && "scanline")}>
        {/* ===== REAL MJPEG VIDEO FEED ===== */}
        {isScanning ? (
          <img
            src="http://localhost:8000/video_feed"
            alt="Live camera feed"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-muted text-muted-foreground">
            Camera inactive
          </div>
        )}

        {/* ===== UI OVERLAYS ===== */}

        {/* Camera overlay effects */}
        <div className="camera-overlay pointer-events-none absolute inset-0" />

        {/* Center focus target */}
        {isScanning && (
          <>
            <div className="scan-target absolute left-1/2 top-1/2 h-32 w-32 -translate-x-1/2 -translate-y-1/2" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <Focus className="h-12 w-12 text-primary opacity-50" />
            </div>
          </>
        )}

        {/* Corner markers */}
        <div className="absolute left-4 top-4 h-8 w-8 border-l-2 border-t-2 border-primary/50" />
        <div className="absolute right-4 top-4 h-8 w-8 border-r-2 border-t-2 border-primary/50" />
        <div className="absolute bottom-4 left-4 h-8 w-8 border-b-2 border-l-2 border-primary/50" />
        <div className="absolute bottom-4 right-4 h-8 w-8 border-b-2 border-r-2 border-primary/50" />

        {/* Camera metadata */}
        <div className="absolute left-4 top-4 mt-10 space-y-1 font-mono text-xs text-muted-foreground">
          <p>CAM-01 | SYSTEM CAMERA</p>
          <p>STREAM: MJPEG</p>
          <p>MODE: {isScanning ? "ACTIVE" : "IDLE"}</p>
        </div>

        {/* Last scan indicator */}
        {lastScan && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 animate-fade-in rounded border border-success/30 bg-success/10 px-4 py-2 backdrop-blur-sm">
            <div className="flex items-center gap-2">
              <Scan className="h-4 w-4 text-success" />
              <span className="font-mono text-sm text-success">
                {lastScan.type}: {lastScan.data}
              </span>
            </div>
          </div>
        )}

        {/* Timestamp */}
        <div className="absolute bottom-4 right-4 font-mono text-xs text-muted-foreground">
          {new Date().toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
};
