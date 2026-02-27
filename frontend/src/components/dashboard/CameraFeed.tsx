import { Video, Scan, Focus, Camera, Zap } from "lucide-react";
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
  const lastScannedRef = useRef<string>("");
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [scanCount, setScanCount] = useState(0);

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
          facingMode: "environment",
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
            setScanCount((prev) => prev + 1);

            onScanResult?.(code.data);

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
    <div className="space-y-4">
      {/* Camera Status Bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="relative">
            <div
              className={cn(
                "flex h-12 w-12 items-center justify-center rounded-full border-2 transition-all",
                isCameraOn
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-muted bg-muted text-muted-foreground"
              )}
            >
              <Video className="h-6 w-6" />
            </div>
            {isCameraOn && isScanning && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex h-4 w-4 rounded-full bg-green-500"></span>
              </span>
            )}
          </div>
          <div>
            <h3 className="font-semibold">Camera Feed</h3>
            <p className="text-sm text-muted-foreground">
              {!isCameraOn
                ? "Camera offline"
                : isScanning
                ? "Actively scanning for QR codes"
                : "Camera ready"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:gap-6">
          {/* Scan Counter */}
          {isScanning && (
            <div className="flex items-center gap-2 rounded-md bg-primary/10 px-3 py-1.5">
              <Zap className="h-4 w-4 text-primary" />
              <span className="font-mono text-sm font-semibold text-primary">
                {scanCount} scans
              </span>
            </div>
          )}

          {/* Camera Toggle */}
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <Camera className="h-4 w-4 text-muted-foreground" />
              Camera
            </label>
            <Switch
              checked={isCameraOn}
              onCheckedChange={setIsCameraOn}
              aria-label="Toggle camera"
            />
          </div>
        </div>
      </div>

      {/* Video Container */}
      <div className="relative aspect-video w-full overflow-hidden rounded-lg border-2 border-border bg-gray-900 shadow-2xl">
        {/* Video element */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="h-full w-full object-cover"
        />

        {/* Hidden canvas */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Camera OFF overlay */}
        {!isCameraOn && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-gray-900 to-gray-800">
            <div className="rounded-full bg-gray-800/50 p-6">
              <Camera className="h-12 w-12 text-gray-600" />
            </div>
            <div className="text-center">
              <p className="text-lg font-semibold text-gray-400">Camera is off</p>
              <p className="text-sm text-gray-500">
                Enable camera to start scanning
              </p>
            </div>
          </div>
        )}

        {/* Idle overlay (camera ON but scanning OFF) */}
        {isCameraOn && !isScanning && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="text-center">
              <div className="mb-3 inline-flex rounded-full bg-white/10 p-4">
                <Scan className="h-8 w-8 text-white/70" />
              </div>
              <p className="text-lg font-medium text-white">Ready to scan</p>
              <p className="text-sm text-white/60">Press Start to begin</p>
            </div>
          </div>
        )}

        {/* Scanning overlay with improved focus frame */}
        {isScanning && isCameraOn && (
          <div className="pointer-events-none absolute inset-0">
            {/* Darkened edges */}
            <div className="absolute inset-0 bg-black/40"></div>

            {/* Scanning frame */}
            <div className="absolute left-1/2 top-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 sm:h-64 sm:w-64">
              {/* Clear center */}
              <div className="absolute inset-4 bg-transparent"></div>

              {/* Animated corners */}
              <div className="absolute left-0 top-0 h-10 w-10 border-l-4 border-t-4 border-primary shadow-lg shadow-primary/50 transition-all sm:h-16 sm:w-16"></div>
              <div className="absolute right-0 top-0 h-10 w-10 border-r-4 border-t-4 border-primary shadow-lg shadow-primary/50 transition-all sm:h-16 sm:w-16"></div>
              <div className="absolute bottom-0 left-0 h-10 w-10 border-b-4 border-l-4 border-primary shadow-lg shadow-primary/50 transition-all sm:h-16 sm:w-16"></div>
              <div className="absolute bottom-0 right-0 h-10 w-10 border-b-4 border-r-4 border-primary shadow-lg shadow-primary/50 transition-all sm:h-16 sm:w-16"></div>

              {/* Scanning line */}
              <div className="absolute inset-x-0 top-0 h-1 animate-scan bg-gradient-to-r from-transparent via-primary to-transparent shadow-lg shadow-primary/50"></div>
            </div>

            {/* Instruction text */}
            <div className="absolute bottom-4 left-1/2 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-full bg-black/70 px-4 py-2 text-center backdrop-blur-sm sm:bottom-8 sm:w-auto sm:px-6">
              <p className="text-xs font-medium text-white sm:text-sm">
                Position QR code in the frame
              </p>
            </div>
          </div>
        )}

        {/* Success notification */}
        {lastScan && (
          <div className="absolute left-4 right-4 top-4 animate-in slide-in-from-top">
            <div className="flex items-start gap-3 rounded-lg border border-green-500/50 bg-green-500/90 p-4 shadow-xl backdrop-blur-sm">
              <div className="flex-shrink-0">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
                  <Focus className="h-5 w-5 text-white" />
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/90">
                  {lastScan.type} Detected
                </p>
                <p className="mt-1 break-all font-mono text-sm text-white">
                  {lastScan.data}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Status badge */}
        <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/20 bg-black/60 px-4 py-2 backdrop-blur-sm">
          <div
            className={cn(
              "h-2 w-2 rounded-full",
              !isCameraOn
                ? "bg-gray-500"
                : isScanning
                ? "animate-pulse bg-green-500"
                : "bg-yellow-500"
            )}
          ></div>
          <span className="font-mono text-xs font-semibold uppercase text-white">
            {!isCameraOn ? "Offline" : isScanning ? "Scanning" : "Standby"}
          </span>
        </div>

        {/* Timestamp */}
        <div className="absolute bottom-4 right-4 rounded-full border border-white/20 bg-black/60 px-4 py-2 font-mono text-xs text-white backdrop-blur-sm">
          {new Date().toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
};

// import { Video, Scan, Focus, Camera } from "lucide-react";
// import { cn } from "@/lib/utils";
// import { useCallback, useEffect, useRef, useState } from "react";
// import jsQR from "jsqr";
// import { Switch } from "@/components/ui/switch";

// export type ActionStatus = "idle" | "ready" | "sending" | "sent";

// interface CameraFeedProps {
//   isScanning: boolean;
//   lastScan?: {
//     type: string;
//     data: string;
//   };
//   onScanResult?: (data: string) => void;
// }

// export const CameraFeed = ({
//   isScanning,
//   lastScan,
//   onScanResult,
// }: CameraFeedProps) => {
//   const videoRef = useRef<HTMLVideoElement>(null);
//   const canvasRef = useRef<HTMLCanvasElement>(null);
//   const animationRef = useRef<number>();
//   const streamRef = useRef<MediaStream | null>(null);
//   const lastScannedRef = useRef<string>(""); // Prevent duplicate scans
//   const [isCameraOn, setIsCameraOn] = useState(true);

//   const stopCamera = useCallback(() => {
//     if (streamRef.current) {
//       streamRef.current.getTracks().forEach((track) => track.stop());
//       streamRef.current = null;
//     }
//     if (videoRef.current) {
//       videoRef.current.srcObject = null;
//     }
//     if (animationRef.current) {
//       cancelAnimationFrame(animationRef.current);
//     }
//   }, []);

//   const startCamera = useCallback(async () => {
//     try {
//       const mediaStream = await navigator.mediaDevices.getUserMedia({
//         video: {
//           facingMode: "environment", // Use back camera on mobile
//           width: { ideal: 1280 },
//           height: { ideal: 720 },
//         },
//       });
//       streamRef.current = mediaStream;
//       if (videoRef.current) {
//         videoRef.current.srcObject = mediaStream;
//       }
//     } catch (error) {
//       console.error("Error accessing camera:", error);
//       alert("Camera access denied. Please allow camera permissions.");
//     }
//   }, []);

//   // Initialize / teardown camera on toggle
//   useEffect(() => {
//     if (isCameraOn) {
//       startCamera();
//     } else {
//       stopCamera();
//     }

//     return () => {
//       stopCamera();
//     };
//   }, [isCameraOn, startCamera, stopCamera]);

//   // QR Code scanning logic
//   useEffect(() => {
//     if (!isScanning || !isCameraOn || !videoRef.current || !canvasRef.current) {
//       if (animationRef.current) {
//         cancelAnimationFrame(animationRef.current);
//       }
//       return;
//     }

//     const video = videoRef.current;
//     const canvas = canvasRef.current;
//     const ctx = canvas.getContext("2d");

//     const scanQRCode = () => {
//       if (video.readyState === video.HAVE_ENOUGH_DATA) {
//         canvas.width = video.videoWidth;
//         canvas.height = video.videoHeight;

//         if (ctx) {
//           ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
//           const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
//           const code = jsQR(imageData.data, imageData.width, imageData.height, {
//             inversionAttempts: "dontInvert",
//           });

//           if (code && code.data !== lastScannedRef.current) {
//             console.log("QR Code detected:", code.data);
//             lastScannedRef.current = code.data;

//             onScanResult?.(code.data);
            
//             // Reset after 2 seconds to allow rescanning
//             setTimeout(() => {
//               lastScannedRef.current = "";
//             }, 2000);
//           }
//         }
//       }

//       animationRef.current = requestAnimationFrame(scanQRCode);
//     };

//     scanQRCode();

//     return () => {
//       if (animationRef.current) {
//         cancelAnimationFrame(animationRef.current);
//       }
//     };
//   }, [isScanning, isCameraOn, onScanResult]);

//   return (
//     <div className="relative w-full aspect-video bg-gray-900 rounded-lg overflow-hidden">
//       {/* Header */}
//       <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between p-4 bg-gradient-to-b from-black/50 to-transparent">
//         <div className="flex items-center gap-2 text-white">
//           <Video className="w-5 h-5" />
//           <span className="font-medium">Live Camera Feed</span>
//         </div>
//         <div className="flex items-center gap-3">
//           <div
//             className={cn(
//               "flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold",
//               !isCameraOn
//                 ? "bg-gray-800 text-gray-400"
//                 : isScanning
//                 ? "bg-red-500 text-white animate-pulse"
//                 : "bg-gray-700 text-gray-300"
//             )}
//           >
//             <Scan className="w-3 h-3" />
//             {!isCameraOn ? "CAMERA OFF" : isScanning ? "SCANNING" : "STANDBY"}
//           </div>
//           <div className="flex items-center gap-2 text-white">
//             <Camera className="w-4 h-4" />
//             <span className="text-xs font-medium">Shutter</span>
//             <Switch
//               checked={isCameraOn}
//               onCheckedChange={setIsCameraOn}
//               aria-label="Toggle camera shutter"
//             />
//           </div>
//         </div>
//       </div>

//       {/* Camera Container */}
//       <div className="relative w-full h-full">
//         {/* Video element for camera stream */}
//         <video
//           ref={videoRef}
//           autoPlay
//           playsInline
//           muted
//           className="w-full h-full object-cover"
//         />

//         {/* Hidden canvas for QR scanning */}
//         <canvas ref={canvasRef} className="hidden" />

//         {/* Idle overlay (camera ON but scanning OFF) */}
//         {isCameraOn && !isScanning && (
//           <div className="absolute inset-0 flex items-center justify-center bg-black/40">
//             <p className="text-white/60 text-sm">Camera idle</p>
//           </div>
//         )}

//         {/* Camera OFF overlay */}
//         {!isCameraOn && (
//           <div className="absolute inset-0 flex items-center justify-center bg-black/70">
//             <p className="text-white/70 text-sm">Camera off</p>
//           </div>
//         )}

//         {/* Focus Overlay */}
//         {isScanning && (
//           <div className="absolute inset-0 pointer-events-none">
//             {/* Corner brackets */}
//             <div className="absolute top-1/4 left-1/4 w-1/2 h-1/2">
//               {/* Top-left */}
//               <div className="absolute top-0 left-0 w-12 h-12 border-t-4 border-l-4 border-blue-500" />
//               {/* Top-right */}
//               <div className="absolute top-0 right-0 w-12 h-12 border-t-4 border-r-4 border-blue-500" />
//               {/* Bottom-left */}
//               <div className="absolute bottom-0 left-0 w-12 h-12 border-b-4 border-l-4 border-blue-500" />
//               {/* Bottom-right */}
//               <div className="absolute bottom-0 right-0 w-12 h-12 border-b-4 border-r-4 border-blue-500" />
//             </div>

//             {/* Scanning line animation */}
//             <div className="absolute top-1/4 left-1/4 w-1/2 h-1/2 overflow-hidden">
//               <div className="w-full h-0.5 bg-blue-500 animate-scan" />
//             </div>
//           </div>
//         )}

//         {/* Last scan result overlay */}
//         {lastScan && (
//           <div className="absolute bottom-20 left-4 right-4 bg-green-500/90 text-white p-3 rounded-lg animate-in slide-in-from-bottom">
//             <div className="flex items-start gap-2">
//               <Focus className="w-5 h-5 mt-0.5 flex-shrink-0" />
//               <div className="flex-1 min-w-0">
//                 <p className="text-xs font-semibold uppercase">
//                   {lastScan.type}
//                 </p>
//                 <p className="text-sm font-mono break-all">{lastScan.data}</p>
//               </div>
//             </div>
//           </div>
//         )}

//         {/* Timestamp */}
//         <div className="absolute bottom-4 left-4 bg-black/50 text-white px-3 py-1 rounded text-xs font-mono">
//           {new Date().toLocaleTimeString()}
//         </div>
//       </div>
//     </div>
//   );
// };
