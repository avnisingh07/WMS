import { Video, Scan, Focus, Camera } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Switch } from "@/components/ui/switch";

export type ActionStatus = "idle" | "ready" | "sending" | "sent";

interface CameraFeedProps {
  isScanning: boolean;
  lastScan?: {
    type: string;
    data: string;
  };
  onScanResult?: (data: string) => void;
}

export const CameraFeed = ({
  isScanning,
  lastScan,
  onScanResult,
}: CameraFeedProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();
  const streamRef = useRef<MediaStream | null>(null);
  const lastScannedRef = useRef<string>(""); // Prevent duplicate scans
  const [isCameraOn, setIsCameraOn] = useState(true);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
  }, []);

  const startCamera = useCallback(async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment", // Use back camera on mobile
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      streamRef.current = mediaStream;
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (error) {
      console.error("Error accessing camera:", error);
      alert("Camera access denied. Please allow camera permissions.");
    }
  }, []);

  // Initialize / teardown camera on toggle
  useEffect(() => {
    if (isCameraOn) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [isCameraOn, startCamera, stopCamera]);

  // QR Code scanning logic
  useEffect(() => {
    if (!isScanning || !isCameraOn || !videoRef.current || !canvasRef.current) {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    const scanQRCode = () => {
      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "dontInvert",
          });

          if (code && code.data !== lastScannedRef.current) {
            console.log("QR Code detected:", code.data);
            lastScannedRef.current = code.data;

            onScanResult?.(code.data);
            
            // Reset after 2 seconds to allow rescanning
            setTimeout(() => {
              lastScannedRef.current = "";
            }, 2000);
          }
        }
      }

      animationRef.current = requestAnimationFrame(scanQRCode);
    };

    scanQRCode();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isScanning, isCameraOn, onScanResult]);

  return (
    <div className="relative w-full aspect-video bg-gray-900 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between p-4 bg-gradient-to-b from-black/50 to-transparent">
        <div className="flex items-center gap-2 text-white">
          <Video className="w-5 h-5" />
          <span className="font-medium">Live Camera Feed</span>
        </div>
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold",
              !isCameraOn
                ? "bg-gray-800 text-gray-400"
                : isScanning
                ? "bg-red-500 text-white animate-pulse"
                : "bg-gray-700 text-gray-300"
            )}
          >
            <Scan className="w-3 h-3" />
            {!isCameraOn ? "CAMERA OFF" : isScanning ? "SCANNING" : "STANDBY"}
          </div>
          <div className="flex items-center gap-2 text-white">
            <Camera className="w-4 h-4" />
            <span className="text-xs font-medium">Shutter</span>
            <Switch
              checked={isCameraOn}
              onCheckedChange={setIsCameraOn}
              aria-label="Toggle camera shutter"
            />
          </div>
        </div>
      </div>

      {/* Camera Container */}
      <div className="relative w-full h-full">
        {/* Video element for camera stream */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover"
        />

        {/* Hidden canvas for QR scanning */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Idle overlay (camera ON but scanning OFF) */}
        {isCameraOn && !isScanning && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <p className="text-white/60 text-sm">Camera idle</p>
          </div>
        )}

        {/* Camera OFF overlay */}
        {!isCameraOn && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70">
            <p className="text-white/70 text-sm">Camera off</p>
          </div>
        )}

        {/* Focus Overlay */}
        {isScanning && (
          <div className="absolute inset-0 pointer-events-none">
            {/* Corner brackets */}
            <div className="absolute top-1/4 left-1/4 w-1/2 h-1/2">
              {/* Top-left */}
              <div className="absolute top-0 left-0 w-12 h-12 border-t-4 border-l-4 border-blue-500" />
              {/* Top-right */}
              <div className="absolute top-0 right-0 w-12 h-12 border-t-4 border-r-4 border-blue-500" />
              {/* Bottom-left */}
              <div className="absolute bottom-0 left-0 w-12 h-12 border-b-4 border-l-4 border-blue-500" />
              {/* Bottom-right */}
              <div className="absolute bottom-0 right-0 w-12 h-12 border-b-4 border-r-4 border-blue-500" />
            </div>

            {/* Scanning line animation */}
            <div className="absolute top-1/4 left-1/4 w-1/2 h-1/2 overflow-hidden">
              <div className="w-full h-0.5 bg-blue-500 animate-scan" />
            </div>
          </div>
        )}

        {/* Last scan result overlay */}
        {lastScan && (
          <div className="absolute bottom-20 left-4 right-4 bg-green-500/90 text-white p-3 rounded-lg animate-in slide-in-from-bottom">
            <div className="flex items-start gap-2">
              <Focus className="w-5 h-5 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold uppercase">
                  {lastScan.type}
                </p>
                <p className="text-sm font-mono break-all">{lastScan.data}</p>
              </div>
            </div>
          </div>
        )}

        {/* Timestamp */}
        <div className="absolute bottom-4 left-4 bg-black/50 text-white px-3 py-1 rounded text-xs font-mono">
          {new Date().toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
};
