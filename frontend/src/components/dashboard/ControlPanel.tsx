import {
  Play,
  Square,
  RotateCcw,
  Send,
  MapPin,
  Activity,
  CheckCircle2,
  AlertCircle,
  Loader2,
  XCircle,
  Zap,
  Radio,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ActionStatus = "idle" | "sending" | "sent" | "error";
export type OperationMode = "test" | "production";

interface ControlPanelProps {
  isScanning: boolean;
  fmsStatus: "online" | "offline";
  actionStatus: ActionStatus;
  operationMode: OperationMode;
  selectedStation: string | null;
  selectedPickStation: string | null;
  selectedDropStation: string | null;
  lastFmsResponse: {
    task_id: string;
    station: string;
    robotName: string;
    robotId: string;
    status: string;
    message?: string;
  } | null;

  onStart: () => void;
  onStop: () => void;
  onReset: () => void;
  onSendAction: () => void;
  onOperationModeChange: (mode: OperationMode) => void;
  onStationChange: (stationId: string) => void;
  onPickStationChange: (stationId: string) => void;
  onDropStationChange: (stationId: string) => void;
  onCancelTask?: () => void;
  cancelStatus?: ActionStatus;
  canCancel?: boolean;
  showModeSwitch?: boolean;
  cancelTarget?: {
    fmsTaskId?: string | null;
    robotId?: string | null;
  };
  cancelVerification?: {
    state: "idle" | "checking" | "confirmed" | "failed";
    status?: string | null;
    updatedAt?: string | null;
    message?: string | null;
  };
  activeTask?: {
    taskId?: string | null;
    status?: string | null;
    phase?: string | null;
    progress?: number | null;
    updatedAt?: string | null;
    isActive?: boolean;
  };
}

export const ControlPanel = ({
  isScanning,
  fmsStatus,
  actionStatus,
  operationMode,
  selectedStation,
  selectedPickStation,
  selectedDropStation,
  lastFmsResponse,
  onStart,
  onStop,
  onReset,
  onSendAction,
  onOperationModeChange,
  onStationChange,
  onPickStationChange,
  onDropStationChange,
  onCancelTask,
  cancelStatus = "idle",
  canCancel = false,
  showModeSwitch = true,
  cancelTarget,
  cancelVerification,
  activeTask,
}: ControlPanelProps) => {
  const stationId = selectedStation ?? "";
  const pickStationId = selectedPickStation ?? "";
  const dropStationId = selectedDropStation ?? "";
  const stations = [
    "station-ws-pick-2",
    "station-ws-pick3",
    "station-pick-store-3",
    "ST01",
    "ST02",
    "ST03",
    "ST04",
    "ST05",
    "ST06",
    "ST07",
    "ST08",
    "ST09",
    "ST10", 
  ];
  const requiresStationSelection =
    operationMode === "production" ? !pickStationId || !dropStationId : !stationId;

  return (
    <div className="flex h-full flex-col gap-4 rounded-xl border border-border/50 bg-gradient-to-br from-card to-card/80 p-6 shadow-xl backdrop-blur-sm">
      {/* Header with glassmorphism effect */}
      <div className="flex items-center justify-between border-b border-border/40 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Zap className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight">Control Panel</h2>
            <p className="text-xs text-muted-foreground">System Operations</p>
          </div>
        </div>
      </div>

      {/* FMS Status Card - Enhanced */}
      <div
        className={cn(
          "group relative overflow-hidden rounded-xl border-2 p-4 transition-all duration-300",
          fmsStatus === "online"
            ? "border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 hover:border-emerald-500/50"
            : "border-rose-500/30 bg-gradient-to-br from-rose-500/10 to-rose-500/5 hover:border-rose-500/50"
        )}
      >
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex h-12 w-12 items-center justify-center rounded-xl shadow-lg transition-transform duration-300 group-hover:scale-110",
                fmsStatus === "online"
                  ? "bg-emerald-500/20 text-emerald-600 shadow-emerald-500/20"
                  : "bg-rose-500/20 text-rose-600 shadow-rose-500/20"
              )}
            >
              <Radio className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                FMS Connection
              </p>
              <p
                className={cn(
                  "font-mono text-lg font-bold uppercase tracking-wide",
                  fmsStatus === "online" ? "text-emerald-400" : "text-rose-400"
                )}
              >
                {fmsStatus}
              </p>
            </div>
          </div>
          <div className="relative">
            <div
              className={cn(
                "h-4 w-4 rounded-full",
                fmsStatus === "online"
                  ? "animate-pulse bg-emerald-400 shadow-lg shadow-emerald-400/50"
                  : "bg-rose-400"
              )}
            />
            {fmsStatus === "online" && (
              <div className="absolute inset-0 animate-ping rounded-full bg-emerald-500 opacity-75" />
            )}
          </div>
        </div>

        {/* Subtle gradient overlay */}
        <div
          className={cn(
            "absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100",
            fmsStatus === "online"
              ? "bg-gradient-to-r from-transparent via-emerald-500/5 to-transparent"
              : "bg-gradient-to-r from-transparent via-rose-500/5 to-transparent"
          )}
        />
      </div>

      {/* Scanner Controls - Improved layout */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 text-muted-foreground" />
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Scanner Controls
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <Button
            onClick={onStart}
            disabled={isScanning}
            variant="outline"
            className={cn(
              "group relative h-16 flex-col gap-2.5 overflow-hidden border-2 transition-all duration-200 sm:h-24",
              !isScanning
                ? "border-emerald-500/40 bg-emerald-500/5 text-muted-foreground hover:border-emerald-500 hover:bg-emerald-500/15 hover:text-foreground hover:shadow-lg hover:shadow-emerald-500/20"
                : "border-border/50 opacity-50"
            )}
          >
            <Play
              className={cn(
                "h-6 w-6 transition-transform duration-200",
                !isScanning && "group-hover:scale-110"
              )}
            />
            <span className="text-xs font-semibold">Start Scan</span>
          </Button>

          <Button
            onClick={onStop}
            disabled={!isScanning}
            variant="outline"
            className={cn(
              "group relative h-16 flex-col gap-2.5 overflow-hidden border-2 transition-all duration-200 sm:h-24",
              isScanning
                ? "border-rose-500/40 bg-rose-500/5 text-muted-foreground hover:border-rose-500 hover:bg-rose-500/15 hover:shadow-lg hover:text-foreground hover:shadow-rose-500/20"
                : "border-border/50 opacity-50"
            )}
          >
            <Square
              className={cn(
                "h-6 w-6 transition-transform duration-200",
                isScanning && "group-hover:scale-110"
              )}
            />
            <span className="text-xs font-semibold">Stop Scan</span>
          </Button>

          <Button
            onClick={onReset}
            variant="outline"
            className="group relative h-16 flex-col gap-2.5 overflow-hidden border-2 border-amber-500/40 bg-amber-500/5 text-amber-700 transition-all duration-200 hover:border-amber-500 hover:bg-amber-500/15 hover:text-foreground hover:shadow-lg hover:shadow-amber-500/20 sm:h-24"
          >
            <RotateCcw className="h-6 w-6 transition-transform duration-200 group-hover:rotate-180" />
            <span className="text-xs font-semibold">Reset</span>
          </Button>
        </div>
      </div>

      {showModeSwitch && (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Mode
          </p>
          <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-border/60 bg-muted/20 p-1.5">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOperationModeChange("test")}
              className={cn(
                "h-9 text-xs font-semibold uppercase tracking-wide",
                operationMode === "test"
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Test
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOperationModeChange("production")}
              className={cn(
                "h-9 text-xs font-semibold uppercase tracking-wide",
                operationMode === "production"
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Production
            </Button>
          </div>
        </div>
      )}

      {operationMode === "production" ? (
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <MapPin className="h-4 w-4" />
            Production Stations
          </label>
          <div className="space-y-2.5">
            <div className="relative">
              <select
                value={pickStationId}
                onChange={(e) => {
                  e.preventDefault();
                  onPickStationChange(e.target.value);
                }}
                className={cn(
                  "w-full rounded-xl border-2 bg-background/50 px-4 py-3.5 pr-10 text-sm font-medium shadow-sm backdrop-blur-sm transition-all",
                  "hover:bg-background/80 hover:shadow-md",
                  "focus:border-primary focus:bg-background focus:outline-none focus:ring-4 focus:ring-primary/20",
                  pickStationId ? "border-primary/50 text-foreground" : "border-border text-muted-foreground"
                )}
              >
                <option value="" disabled>
                  Select pick station...
                </option>

                {stations.map((station) => (
                  <option key={`pick-${station}`} value={station}>
                    {station}
                  </option>
                ))}
              </select>
              <MapPin className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </div>
            <div className="relative">
              <select
                value={dropStationId}
                onChange={(e) => {
                  e.preventDefault();
                  onDropStationChange(e.target.value);
                }}
                className={cn(
                  "w-full rounded-xl border-2 bg-background/50 px-4 py-3.5 pr-10 text-sm font-medium shadow-sm backdrop-blur-sm transition-all",
                  "hover:bg-background/80 hover:shadow-md",
                  "focus:border-primary focus:bg-background focus:outline-none focus:ring-4 focus:ring-primary/20",
                  dropStationId ? "border-primary/50 text-foreground" : "border-border text-muted-foreground"
                )}
              >
                <option value="" disabled>
                  Select drop station...
                </option>

                {stations.map((station) => (
                  <option key={`drop-${station}`} value={station}>
                    {station}
                  </option>
                ))}
              </select>
              <MapPin className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          {(pickStationId || dropStationId) && (
            <div className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-medium text-primary shadow-sm animate-in fade-in slide-in-from-top-1 duration-200">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                Pick: <span className="font-bold">{pickStationId || "-"}</span> | Drop:{" "}
                <span className="font-bold">{dropStationId || "-"}</span>
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <MapPin className="h-4 w-4" />
            Target Station
          </label>

          <div className="relative">
            <select
              value={stationId}
              onChange={(e) => {
                e.preventDefault();
                onStationChange(e.target.value);
              }}
              className={cn(
                "w-full appearance-none rounded-xl border-2 bg-background/50 px-4 py-3.5 pr-10 text-sm font-medium shadow-sm backdrop-blur-sm transition-all",
                "hover:bg-background/80 hover:shadow-md",
                "focus:border-primary focus:bg-background focus:outline-none focus:ring-4 focus:ring-primary/20",
                stationId ? "border-primary/50 text-foreground" : "border-border text-muted-foreground"
              )}
            >
              <option value="" disabled>
                Select a station...
              </option>
              {Array.from({ length: 10 }, (_, i) => {
                const optionStationId = `ST${String(i + 1).padStart(2, "0")}`;
                return (
                  <option key={optionStationId} value={optionStationId}>
                    {optionStationId}
                  </option>
                );
              })}
            </select>
            <MapPin className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>

          {stationId && (
            <div className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-medium text-primary shadow-sm animate-in fade-in slide-in-from-top-1 duration-200">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                Target: <span className="font-bold">{stationId}</span>
              </span>
            </div>
          )}
        </div>
      )}

      {(activeTask?.status || activeTask?.isActive || activeTask?.taskId) && (
        <div className="rounded-xl border border-border/60 bg-muted/40 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-muted-foreground">Active Task</span>
              {activeTask.taskId && (
                <span className="rounded-full border border-border/60 bg-background/70 px-2 py-0.5 font-mono">
                  {activeTask.taskId}
                </span>
              )}
              {activeTask.status && (
                <span className="rounded-full border border-border/60 bg-background/70 px-2 py-0.5 font-semibold uppercase tracking-wide">
                  {activeTask.status}
                </span>
              )}
              {!activeTask.status && activeTask.isActive && (
                <span className="rounded-full border border-border/60 bg-background/70 px-2 py-0.5 font-semibold uppercase tracking-wide">
                  Waiting for status
                </span>
              )}
              {activeTask.phase && (
                <span className="rounded-full border border-border/60 bg-background/70 px-2 py-0.5">
                  {activeTask.phase}
                </span>
              )}
            </div>
            {activeTask.updatedAt && (
              <span className="text-[10px] text-muted-foreground/80">
                Updated {activeTask.updatedAt}
              </span>
            )}
          </div>
          {typeof activeTask.progress === "number" && (
            <div className="mt-2">
              <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                <span>Progress</span>
                <span className="font-semibold text-foreground">
                  {Math.round(activeTask.progress)}%
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-border/60">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    activeTask.isActive ? "bg-emerald-500" : "bg-muted-foreground"
                  )}
                  style={{ width: `${Math.min(100, Math.max(0, activeTask.progress))}%` }}
                />
              </div>
            </div>
          )}
          {activeTask.isActive && (
            <div className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-amber-600">
              Task in progress — send disabled
            </div>
          )}
        </div>
      )}

      {/* Send Action Button - Premium design */}
      <Button
        onClick={onSendAction}
        disabled={
          fmsStatus !== "online" ||
          actionStatus === "sending" ||
          (requiresStationSelection && actionStatus !== "error") ||
          Boolean(activeTask?.isActive)
        }
        className={cn(
          "group relative h-14 w-full gap-3 overflow-hidden text-base font-bold shadow-lg transition-all duration-300",
          "disabled:opacity-50 disabled:shadow-none",
          actionStatus === "idle" && "bg-slate-900 text-white hover:bg-slate-800 hover:shadow-xl hover:shadow-slate-900/30",
          actionStatus === "sending" && "bg-amber-500 text-foreground hover:bg-amber-600 shadow-amber-500/30",
          actionStatus === "sent" && "bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-600/30",
          actionStatus === "error" && "bg-rose-600 text-white hover:bg-rose-700 shadow-rose-600/30"
        )}
      >
        <div className="relative z-10 flex items-center gap-3">
          {actionStatus === "sending" && (
            <Loader2 className="h-5 w-5 animate-spin" />
          )}
          {actionStatus === "sent" && <CheckCircle2 className="h-5 w-5" />}
          {actionStatus === "error" && <AlertCircle className="h-5 w-5" />}
          {actionStatus === "idle" && <Send className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-1" />}

          <span>
            {actionStatus === "idle" && (activeTask?.isActive ? "Task In Progress" : "Send Action to FMS")}
            {actionStatus === "sending" && "Sending Action..."}
            {actionStatus === "sent" && "Action Sent Successfully"}
            {actionStatus === "error" && "Retry Action"}
          </span>
        </div>

        {/* Animated gradient overlay */}
        <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-500 group-hover:translate-x-full" />
      </Button>

      {onCancelTask && (
        <div className="space-y-2">
          {cancelTarget?.fmsTaskId && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs font-semibold text-foreground/80">
              <span>Cancel Target:</span>
              <span className="rounded-full border border-border/60 bg-background/70 px-2 py-0.5 font-mono">
                {cancelTarget.fmsTaskId}
              </span>
              <span className="text-muted-foreground/70">on</span>
              <span className="rounded-full border border-border/60 bg-background/70 px-2 py-0.5 font-mono">
                Robot {cancelTarget.robotId ?? "UNKNOWN"}
              </span>
            </div>
          )}
          {cancelVerification && cancelVerification.state !== "idle" && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/60 bg-background/70 px-3 py-2 text-xs font-semibold text-foreground/80">
              <span className="uppercase text-muted-foreground/80">Stop Status:</span>
              <span
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                  cancelVerification.state === "checking" && "border-amber-500/50 bg-amber-500/10 text-amber-700",
                  cancelVerification.state === "confirmed" && "border-emerald-500/50 bg-emerald-500/10 text-emerald-700",
                  cancelVerification.state === "failed" && "border-rose-500/50 bg-rose-500/10 text-rose-700"
                )}
              >
                {cancelVerification.state}
              </span>
              {cancelVerification.status && (
                <span className="rounded-full border border-border/60 bg-muted/40 px-2 py-0.5 font-mono">
                  {cancelVerification.status}
                </span>
              )}
              {cancelVerification.updatedAt && (
                <span className="text-[10px] text-muted-foreground/70">
                  {cancelVerification.updatedAt}
                </span>
              )}
              {cancelVerification.message && (
                <span className="text-[10px] text-muted-foreground/70">
                  {cancelVerification.message}
                </span>
              )}
            </div>
          )}
          <Button
            onClick={onCancelTask}
            disabled={fmsStatus !== "online" || cancelStatus === "sending" || !canCancel}
            variant="outline"
            className={cn(
              "group relative h-12 w-full gap-3 overflow-hidden text-sm font-bold shadow-sm transition-all duration-300",
              "disabled:opacity-50 disabled:shadow-none",
              cancelStatus === "idle" &&
                "border-rose-500/40 bg-rose-500/5 text-rose-600 hover:border-rose-500 hover:bg-rose-500/15 hover:text-foreground hover:shadow-md hover:shadow-rose-500/20",
              cancelStatus === "sending" &&
                "border-amber-500/40 bg-amber-500/10 text-amber-700 shadow-amber-500/20",
              cancelStatus === "sent" &&
                "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 shadow-emerald-500/20",
              cancelStatus === "error" &&
                "border-rose-600/60 bg-rose-500/10 text-rose-700 shadow-rose-500/20"
            )}
          >
            <div className="relative z-10 flex items-center gap-3">
              {cancelStatus === "sending" && <Loader2 className="h-4 w-4 animate-spin" />}
              {cancelStatus === "sent" && <CheckCircle2 className="h-4 w-4" />}
              {cancelStatus === "error" && <AlertCircle className="h-4 w-4" />}
              {cancelStatus === "idle" && <XCircle className="h-4 w-4 transition-transform duration-200 group-hover:scale-110" />}

              <span>
                {cancelStatus === "idle" && "Cancel FMS Task"}
                {cancelStatus === "sending" && "Cancelling Task..."}
                {cancelStatus === "sent" && "Task Cancelled"}
                {cancelStatus === "error" && "Retry Cancel"}
              </span>
            </div>

            <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent transition-transform duration-500 group-hover:translate-x-full" />
          </Button>
        </div>
      )}

      {lastFmsResponse && (
        <details className="rounded-md border border-border bg-muted/30 text-sm">
          <summary className="flex cursor-pointer items-center justify-between p-3 font-medium">
            <span>FMS Response</span>
            <span className="font-mono text-xs uppercase text-muted-foreground">
              {lastFmsResponse.status}
            </span>
          </summary>
          <div className="border-t border-border/60 p-3">
            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <div className="text-muted-foreground">Task</div>
              <div className="font-mono">{lastFmsResponse.task_id}</div>
              <div className="text-muted-foreground">Station</div>
              <div className="font-mono">{lastFmsResponse.station}</div>
              <div className="text-muted-foreground">Robot</div>
              <div className="font-mono">
                {lastFmsResponse.robotName} ({lastFmsResponse.robotId})
              </div>
              <div className="text-muted-foreground">Message</div>
              <div className="font-mono">
                {lastFmsResponse.message || "-"}
              </div>
            </div>
          </div>
        </details>
      )}

      {/* System Status - Refined */}
      <div className="mt-auto flex flex-col gap-3 rounded-xl border border-border/50 bg-secondary/30 p-4 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-muted-foreground" />
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            System Status
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <div
              className={cn(
                "h-2.5 w-2.5 rounded-full transition-all duration-300",
                isScanning
                  ? "animate-pulse bg-emerald-500 shadow-lg shadow-emerald-500/50"
                  : "bg-slate-400"
              )}
            />
            {isScanning && (
              <div className="absolute inset-0 animate-ping rounded-full bg-emerald-500 opacity-75" />
            )}
          </div>
          <span
            className={cn(
              "font-mono text-sm font-bold uppercase tracking-wide",
              isScanning ? "text-emerald-600" : "text-muted-foreground"
            )}
          >
            {isScanning ? "Active" : "Idle"}
          </span>
        </div>
      </div>
    </div>
  );
};
