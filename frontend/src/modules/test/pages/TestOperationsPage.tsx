// import { useCallback, useEffect, useState } from "react";
// import { QrCode, Fingerprint, Activity, Clock } from "lucide-react";
// import { v4 as uuidv4 } from "uuid";
// import { useNavigate } from "react-router-dom";

// import {
//   checkTestFMSHealth,
//   sendTestActionToFMS,
//   saveTestTaskResponse,
//   TestTaskPayload,
// } from "../api/test.api";
// import { cancelFmsTask } from "@/lib/fmsCancel";

// import { buildTaskFromQR } from "@/lib/qrTaskBuilder";
// import { StatCard } from "@/components/dashboard/StatCard";
// import { CameraFeed } from "@/components/dashboard/CameraFeed";
// import { ControlPanel } from "@/components/dashboard/ControlPanel";
// import { ScanLogTable, ScanEntry } from "@/components/dashboard/ScanLogTable";

// type ActionStatus = "idle" | "sending" | "sent" | "error";

// type FMSResponsePayload = {
//   task_id: string;
//   station: string;
//   robotName: string;
//   robotId: string;
//   status: string;
//   message?: string;
// };

// const HARD_CODED_ROBOT_ID = "2";

// const generateId = () => {
//   if (typeof globalThis.crypto?.randomUUID === "function") {
//     return globalThis.crypto.randomUUID();
//   }
//   return uuidv4();
// };

// const TestOperationsPage = () => {
//   const navigate = useNavigate();
//   const [isScanning, setIsScanning] = useState(false);
//   const [scans, setScans] = useState<ScanEntry[]>([]);
//   const [sessionStart, setSessionStart] = useState<Date | null>(null);
//   const [uptime, setUptime] = useState("00:00:00");

//   const [selectedStation, setSelectedStation] = useState<string | null>(null);
//   const [pendingTask, setPendingTask] = useState<TestTaskPayload | null>(null);
//   const [lastScan, setLastScan] = useState<{ type: ScanEntry["type"]; data: string } | undefined>();
//   const [actionStatus, setActionStatus] = useState<ActionStatus>("idle");
//   const [cancelStatus, setCancelStatus] = useState<ActionStatus>("idle");
//   const [fmsStatus, setFmsStatus] = useState<"online" | "offline">("offline");
//   const [lastFmsResponse, setLastFmsResponse] = useState<FMSResponsePayload | null>(null);
//   const [lastFmsTaskId, setLastFmsTaskId] = useState<string | null>(null);

//   const uniqueCodes = new Set(scans.filter((s) => s.type === "QR").map((s) => s.data)).size;

//   const formatUptime = useCallback((startTime: Date) => {
//     const diff = Date.now() - startTime.getTime();
//     const h = Math.floor(diff / 3600000);
//     const m = Math.floor((diff % 3600000) / 60000);
//     const s = Math.floor((diff % 60000) / 1000);
//     return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
//   }, []);

//   useEffect(() => {
//     if (!sessionStart || !isScanning) return;
//     const i = setInterval(() => setUptime(formatUptime(sessionStart)), 1000);
//     return () => clearInterval(i);
//   }, [sessionStart, isScanning, formatUptime]);

//   useEffect(() => {
//     const interval = setInterval(async () => {
//       const status = await checkTestFMSHealth();
//       setFmsStatus(status);
//     }, 3000);

//     return () => clearInterval(interval);
//   }, []);

//   const handleLocalScan = useCallback((data: string) => {
//     const scan: ScanEntry = { id: generateId(), timestamp: new Date(), type: "QR", data };
//     setScans((prev) => [scan, ...prev]);
//     setLastScan({ type: scan.type, data: scan.data });

//     const task = buildTaskFromQR(data);
//     if (!task) return;

//     setPendingTask(task);
//     setSelectedStation(task.target.stationId);
//     setActionStatus("idle");
//   }, []);

//   const handleStart = async () => {
//     setIsScanning(true);
//     setSessionStart(new Date());
//   };

//   const handleStop = async () => {
//     setIsScanning(false);
//   };

//   const handleReset = () => {
//     setIsScanning(false);
//     setScans([]);
//     setSessionStart(null);
//     setUptime("00:00:00");
//     setLastScan(undefined);
//     setPendingTask(null);
//     setSelectedStation(null);
//     setActionStatus("idle");
//     setCancelStatus("idle");
//     setLastFmsTaskId(null);
//   };

//   const buildTask = (stationId: string): TestTaskPayload => ({
//     task_id: generateId(),
//     action: "MOVE",
//     target: { stationId },
//     priority: 1,
//   });

//   const handleStationChange = (stationId: string) => {
//     setSelectedStation(stationId);
//     setPendingTask(buildTask(stationId));
//     setActionStatus("idle");
//   };

//   const handleSendAction = async () => {
//     if (!pendingTask) return;

//     const testTaskToSend: TestTaskPayload = {
//       ...pendingTask,
//       task_id: generateId(),
//       target: { stationId: selectedStation || pendingTask.target.stationId },
//     };

//     const stationLabel = testTaskToSend.target.stationId || "UNKNOWN";
//     const taskId = testTaskToSend.task_id;

//     try {
//       setActionStatus("sending");
//       setPendingTask(testTaskToSend);
//       setCancelStatus("idle");
//       setLastFmsTaskId(null);

//       const fmsResponse = await sendTestActionToFMS(testTaskToSend);
//       const fmsTaskId =
//         typeof fmsResponse?.taskId === "string" || typeof fmsResponse?.taskId === "number"
//           ? String(fmsResponse.taskId)
//           : typeof fmsResponse?.task_id === "string" || typeof fmsResponse?.task_id === "number"
//           ? String(fmsResponse.task_id)
//           : typeof fmsResponse?.data?.taskId === "string" || typeof fmsResponse?.data?.taskId === "number"
//           ? String(fmsResponse.data.taskId)
//           : typeof fmsResponse?.data?.task_id === "string" || typeof fmsResponse?.data?.task_id === "number"
//           ? String(fmsResponse.data.task_id)
//           : null;

//       const responsePayload: FMSResponsePayload = {
//         task_id: taskId,
//         station: stationLabel,
//         robotName: fmsResponse?.robotName || "UNKNOWN",
//         robotId: fmsResponse?.robotId || "UNKNOWN",
//         status: fmsResponse?.status || "PENDING",
//         message: fmsResponse?.message || "",
//       };

//       if (fmsTaskId) {
//         setLastFmsTaskId(fmsTaskId);
//       }

//       await saveTestTaskResponse(responsePayload).catch(() => undefined);
//       setLastFmsResponse(responsePayload);

//       setScans((prev) => [
//         { id: generateId(), timestamp: new Date(), type: "DISPATCH", data: stationLabel },
//         ...prev,
//       ]);

//       setActionStatus("sent");
//       setTimeout(() => setActionStatus("idle"), 1500);
//     } catch (err: any) {
//       const failedPayload: FMSResponsePayload = {
//         task_id: taskId,
//         station: stationLabel,
//         robotName: "UNKNOWN",
//         robotId: "UNKNOWN",
//         status: "ERROR",
//         message: err?.message || "Dispatch failed",
//       };
//       setLastFmsResponse(failedPayload);
//       await saveTestTaskResponse(failedPayload).catch(() => undefined);
//       setActionStatus("error");
//     }
//   };

//   const handleCancelTask = async () => {
//     if (!lastFmsTaskId) return;

//     try {
//       setCancelStatus("sending");

//       const cancelResponse = await cancelFmsTask({
//         fmsTaskId: lastFmsTaskId,
//         robotId: HARD_CODED_ROBOT_ID,
//       });

//       const cancelData = (cancelResponse as any)?.data ?? cancelResponse;

//       const responsePayload: FMSResponsePayload = {
//         task_id: lastFmsResponse?.task_id || lastFmsTaskId,
//         station: lastFmsResponse?.station || "-",
//         robotName: lastFmsResponse?.robotName || "UNKNOWN",
//         robotId:
//           typeof cancelData?.robotId === "string" || typeof cancelData?.robotId === "number"
//             ? String(cancelData.robotId)
//             : lastFmsResponse?.robotId || HARD_CODED_ROBOT_ID,
//         status: cancelData?.status || "CANCELLED",
//         message:
//           cancelData?.errorMessage ||
//           cancelData?.statusDescription ||
//           cancelResponse?.message ||
//           "Task cancelled",
//       };

//       await saveTestTaskResponse(responsePayload).catch(() => undefined);
//       setLastFmsResponse(responsePayload);
//       setCancelStatus("sent");
//       setTimeout(() => setCancelStatus("idle"), 1500);
//     } catch (err: any) {
//       setLastFmsResponse({
//         task_id: lastFmsResponse?.task_id || lastFmsTaskId,
//         station: lastFmsResponse?.station || "-",
//         robotName: lastFmsResponse?.robotName || "UNKNOWN",
//         robotId: lastFmsResponse?.robotId || HARD_CODED_ROBOT_ID,
//         status: "ERROR",
//         message: err?.message || "Cancel failed",
//       });
//       setCancelStatus("error");
//     }
//   };

//   return (
//     <div className="bg-background">
//       <main className="w-full px-3 py-4 sm:px-4 sm:py-6 lg:px-6 lg:py-8">
//         <div className="mb-6 grid gap-3 sm:mb-8 sm:grid-cols-2 lg:grid-cols-4">
//           <StatCard title="Total Scans" value={scans.filter((scan) => scan.type === "QR").length} icon={<QrCode />} />
//           <StatCard title="Unique Codes" value={uniqueCodes} icon={<Fingerprint />} />
//           <StatCard title="System Status" value={isScanning ? "Running" : "Stopped"} icon={<Activity />} />
//           <StatCard title="Session Uptime" value={uptime} icon={<Clock />} />
//         </div>

//         <div className="grid gap-4 lg:grid-cols-3 lg:gap-8">
//           <div className="lg:col-span-2">
//             <CameraFeed isScanning={isScanning} lastScan={lastScan} onScanResult={handleLocalScan} />
//           </div>

//           <ControlPanel
//             isScanning={isScanning}
//             fmsStatus={fmsStatus}
//             actionStatus={actionStatus}
//             cancelStatus={cancelStatus}
//             canCancel={Boolean(lastFmsTaskId)}
//             operationMode="test"
//             selectedStation={selectedStation}
//             selectedPickStation={null}
//             selectedDropStation={null}
//             lastFmsResponse={lastFmsResponse}
//             onStart={handleStart}
//             onStop={handleStop}
//             onReset={handleReset}
//             onSendAction={handleSendAction}
//             onCancelTask={handleCancelTask}
//             onOperationModeChange={(mode) => navigate(mode === "production" ? "/production" : "/test")}
//             onStationChange={handleStationChange}
//             onPickStationChange={() => undefined}
//             onDropStationChange={() => undefined}
//             showModeSwitch={false}
//           />
//         </div>

//         <div className="mt-6 sm:mt-8">
//           <ScanLogTable scans={scans} />
//         </div>
//       </main>
//     </div>
//   );
// };

// export default TestOperationsPage;
