import {  } from "../api/production.api";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  RefreshCw,
  Route,
  TrendingDown,
  XCircle,
  Zap,
} from "lucide-react";

import {
  fetchTransportMonitoring,
  fetchTransportSnapshots,
  fetchTransportTaskDetail,
  fetchTransportTasks,
  triggerTransportSync,
  type SystemHealth,
  type TransportMonitoringData,
  type TransportPagination,
  type TransportRecentFailure,
  type TransportSnapshotRow,
  type TransportTask,
  type TransportTaskDetail,
} from "../api/production.api";

// ─── Constants ────────────────────────────────────────────────────────────────

const POLL_INTERVAL_MS = 30_000;

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmtTime = (iso: string | null) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const ago = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

const durMs = (ms: number | null) => {
  if (!ms) return "—";
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
};

const taskDuration = (task: TransportTask | TransportRecentFailure): number | null => {
  const start = "fms_started_at" in task ? task.fms_started_at : null;
  const end   = "fms_completed_at" in task ? task.fms_completed_at : null;
  if (!start || !end) return null;
  return new Date(end).getTime() - new Date(start).getTime();
};

const deriveHealth = (data: TransportMonitoringData | null): SystemHealth => {
  if (!data) return "UNKNOWN";
  const snap = data.latestSnapshot;
  if (!snap) return "UNKNOWN";
  if (snap.active_count > 0) return "OPERATIONAL";
  if (snap.failed_last_24h > 0) return "DEGRADED";
  return "IDLE";
};

// ─── Status styling — mirrors Inventory.tsx getStatusStyle exactly ────────────

const statusBadgeClass = (status: string) => {
  const map: Record<string, string> = {
    FAILED:      "border-destructive/40 bg-destructive/10 text-destructive",
    PENDING:     "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    COMPLETED:   "border-primary/30 bg-primary/10 text-primary",
    ACTIVE:      "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300",
    ASSIGNED:    "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300",
    CANCELLED:   "border-orange-500/35 bg-orange-500/10 text-orange-600 dark:text-orange-300",
    DEGRADED:    "border-destructive/40 bg-destructive/10 text-destructive",
    OPERATIONAL: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
    IDLE:        "border-border bg-muted/30 text-muted-foreground",
    UNKNOWN:     "border-border bg-muted/30 text-muted-foreground",
  };
  return map[status] ?? "border-border bg-muted/30 text-muted-foreground";
};

const healthIcon = (h: SystemHealth) => {
  if (h === "OPERATIONAL") return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
  if (h === "DEGRADED")    return <XCircle className="h-4 w-4 text-destructive" />;
  if (h === "IDLE")        return <Clock className="h-4 w-4 text-muted-foreground" />;
  return <Activity className="h-4 w-4 text-muted-foreground" />;
};

const eventDotClass = (type: string) => {
  if (type.includes("FAILED"))    return "bg-destructive";
  if (type.includes("CREATED"))   return "bg-amber-500";
  if (type.includes("STARTED"))   return "bg-sky-500";
  if (type.includes("COMPLETED")) return "bg-emerald-500";
  return "bg-muted-foreground";
};

// ─── Atoms ────────────────────────────────────────────────────────────────────

const StatusBadge = ({ status }: { status: string }) => (
  <span className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(status)}`}>
    <span className={`h-1.5 w-1.5 rounded-full ${["ACTIVE","PENDING","ASSIGNED"].includes(status) ? "animate-pulse bg-current" : "bg-current opacity-70"}`} />
    {status}
  </span>
);

const MiniBar = ({ value, max, colorClass }: { value: number; max: number; colorClass: string }) => (
  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
    <div className={`h-full rounded-full transition-all duration-700 ${colorClass}`} style={{ width: `${Math.min(100, (value / (max || 1)) * 100)}%` }} />
  </div>
);

const Skeleton = ({ className }: { className?: string }) => (
  <div className={`animate-pulse rounded bg-muted ${className}`} />
);

const EmptyState = ({ message }: { message: string }) => (
  <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
    <Activity className="mb-3 h-10 w-10 opacity-30" />
    <p className="text-sm">{message}</p>
  </div>
);

// ─── Task Detail Drawer ───────────────────────────────────────────────────────

const TaskDetailDrawer = ({ taskId, onClose }: { taskId: string; onClose: () => void }) => {
  const [detail, setDetail]   = useState<TransportTaskDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchTransportTaskDetail(taskId)
      .then(setDetail)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [taskId]);

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div
        className="absolute right-0 top-0 h-full w-full max-w-lg overflow-y-auto border-l border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        style={{ animation: "slideInRight 0.22s cubic-bezier(0.16,1,0.3,1)" }}
      >
        {/* Drawer header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-6 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Task Detail</p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">{taskId.split("-").slice(-2).join("-")}</p>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
            ✕
          </button>
        </div>

        <div className="space-y-5 p-6">
          {loading && <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-32" /><Skeleton className="h-40" /></div>}
          {error && <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">{error}</div>}

          {detail && (
            <>
              {/* Route */}
              <div className="rounded-lg border border-border bg-background p-4">
                <div className="mb-4 flex flex-wrap gap-2">
                  <StatusBadge status={detail.status} />
                  {detail.current_phase && (
                    <span className="rounded-md border border-border bg-muted/40 px-2.5 py-0.5 font-mono text-xs text-muted-foreground">
                      {detail.current_phase}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-center">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Pick</p>
                    <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2 font-mono text-lg font-bold text-sky-600 dark:text-sky-300">
                      {detail.pick_station_id ?? "—"}
                    </div>
                  </div>
                  <Route className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="text-center">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Drop</p>
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 font-mono text-lg font-bold text-emerald-600 dark:text-emerald-300">
                      {detail.drop_station_id ?? "—"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-3 gap-3">
                {([ ["Robot", detail.robot_id ?? "—", "text-foreground"], ["Priority", String(detail.priority), "text-amber-600 dark:text-amber-400"], ["Retries", String(detail.retry_count), detail.retry_count > 0 ? "text-destructive" : "text-foreground"], ["Created", ago(detail.fms_created_at), "text-muted-foreground"], ["Duration", durMs(taskDuration(detail)), "text-muted-foreground"], ["Synced", ago(detail.synced_at), "text-muted-foreground"], ] as [string, string, string][]).map(([label, value, cls]) => (
                  <div key={label} className="rounded-lg border border-border bg-background p-3">
                    <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{label}</p>
                    <p className={`mt-1 font-mono text-sm font-semibold ${cls}`}>{value}</p>
                  </div>
                ))}
              </div>

              {/* Error */}
              {detail.error_message && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-destructive">Error</p>
                  <p className="font-mono text-xs leading-relaxed text-destructive/90">{detail.error_message}</p>
                </div>
              )}

              {/* Timeline */}
              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Event Timeline</p>
                {detail.events.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No events recorded</p>
                ) : (
                  <div className="relative pl-4">
                    <div className="absolute bottom-2 left-[7px] top-2 w-px bg-border" />
                    {detail.events.map((ev, i) => (
                      <div key={i} className="relative pb-4 pl-5">
                        <div className={`absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card ${eventDotClass(ev.event_type)}`} />
                        <p className="font-mono text-xs text-muted-foreground">
                          {fmtTime(ev.occurred_at)} · {" "}
                          <span className={`font-semibold ${ev.event_type.includes("FAILED") ? "text-destructive" : ev.event_type.includes("COMPLETED") ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"}`}>
                            {ev.event_type}
                          </span>
                        </p>
                        {ev.message && <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{ev.message}</p>}
                        {(ev.from_status || ev.to_status) && (
                          <div className="mt-1 flex items-center gap-2">
                            {ev.from_status && <StatusBadge status={ev.from_status} />}
                            {ev.from_status && ev.to_status && <span className="text-xs text-muted-foreground">→</span>}
                            {ev.to_status && <StatusBadge status={ev.to_status} />}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ─── Sparkline ────────────────────────────────────────────────────────────────

const ThroughputSparkline = ({ snapshots }: { snapshots: TransportSnapshotRow[] }) => {
  const ordered = [...snapshots].reverse().slice(-20);
  if (ordered.length < 2) return <p className="text-xs text-muted-foreground">Not enough data yet</p>;

  const maxFailed = Math.max(...ordered.map((s) => s.failed_last_24h), 1);
  const W = 100; const H = 40;
  const pts = ordered.map((s, i) => `${(i / (ordered.length - 1)) * W},${H - (s.failed_last_24h / maxFailed) * H}`).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="none" style={{ height: 48 }}>
      <defs>
        <linearGradient id="failGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="hsl(var(--destructive))" stopOpacity="0.3" />
          <stop offset="100%" stopColor="hsl(var(--destructive))" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${H} ${pts} ${W},${H}`} fill="url(#failGrad)" />
      <polyline points={pts} fill="none" stroke="hsl(var(--destructive))" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {ordered.map((s, i) => (
        <circle key={i} cx={(i / (ordered.length - 1)) * W} cy={H - (s.failed_last_24h / maxFailed) * H} r="1.5" fill="hsl(var(--destructive))" />
      ))}
    </svg>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function TransportMonitoringPage() {
  const [monitoring, setMonitoring]             = useState<TransportMonitoringData | null>(null);
  const [snapshots, setSnapshots]               = useState<TransportSnapshotRow[]>([]);
  const [tasks, setTasks]                       = useState<TransportTask[]>([]);
  const [taskPagination, setTaskPagination]     = useState<TransportPagination | null>(null);
  const [taskPage, setTaskPage]                 = useState(1);
  const [taskStatusFilter, setTaskStatusFilter] = useState("");
  const [drawerTaskId, setDrawerTaskId]         = useState<string | null>(null);
  const [expandedFailure, setExpandedFailure]   = useState<string | null>(null);
  const [loading, setLoading]                   = useState(true);
  const [tasksLoading, setTasksLoading]         = useState(false);
  const [syncing, setSyncing]                   = useState(false);
  const [lastRefresh, setLastRefresh]           = useState<Date | null>(null);
  const [error, setError]                       = useState<string | null>(null);
  const [toast, setToast]                       = useState<{ message: string; type: "success" | "error" } | null>(null);
  const pollerRef                               = useRef<ReturnType<typeof setInterval> | null>(null);

  const showToast = (message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadMonitoring = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [mon, snaps] = await Promise.all([fetchTransportMonitoring(), fetchTransportSnapshots(24)]);
      setMonitoring(mon);
      setSnapshots(snaps);
      setLastRefresh(new Date());
    } catch (e: any) {
      setError(e.message ?? "Failed to load monitoring data");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const loadTasks = useCallback(async (page: number, statusFilter: string) => {
    setTasksLoading(true);
    try {
      const { data, pagination } = await fetchTransportTasks(page, 15, statusFilter || undefined);
      setTasks(data);
      setTaskPagination(pagination);
    } catch (e: any) {
      showToast(e.message ?? "Failed to load tasks", "error");
    } finally {
      setTasksLoading(false);
    }
  }, []);

  useEffect(() => { loadMonitoring(false); loadTasks(1, ""); }, [loadMonitoring, loadTasks]);

  useEffect(() => {
    pollerRef.current = setInterval(() => { loadMonitoring(true); loadTasks(taskPage, taskStatusFilter); }, POLL_INTERVAL_MS);
    return () => { if (pollerRef.current) clearInterval(pollerRef.current); };
  }, [loadMonitoring, loadTasks, taskPage, taskStatusFilter]);

  useEffect(() => { loadTasks(taskPage, taskStatusFilter); }, [taskPage, taskStatusFilter, loadTasks]);

  const handleForceSync = async () => {
    setSyncing(true);
    try {
      await triggerTransportSync();
      await loadMonitoring(false);
      showToast("Sync complete", "success");
    } catch (e: any) {
      showToast(e.message ?? "Sync failed", "error");
    } finally {
      setSyncing(false);
    }
  };

  // Derived
  const health         = deriveHealth(monitoring);
  const snap           = monitoring?.latestSnapshot ?? null;
  const totalTasks     = snap?.total_tasks     ?? monitoring?.statusSummary.reduce((s, r) => s + r.count, 0) ?? 0;
  const failedCount    = snap?.failed_last_24h ?? monitoring?.statusSummary.find((r) => r.status === "FAILED")?.count    ?? 0;
  const activeCount    = snap?.active_count    ?? 0;
  const completedCount = snap?.completed_last_24h ?? monitoring?.statusSummary.find((r) => r.status === "COMPLETED")?.count ?? 0;
  const throughput     = snap?.throughput_per_hour ?? 0;

  const stationFailCounts = (monitoring?.recentFailures ?? []).reduce<Record<string, number>>((acc, f) => { const k = f.pick_station_id ?? "UNKNOWN"; acc[k] = (acc[k] ?? 0) + 1; return acc; }, {});
  const stationEntries    = Object.entries(stationFailCounts).sort((a, b) => b[1] - a[1]);
  const stationMax        = stationEntries[0]?.[1] ?? 1;

  const phaseMetrics = snap?.phase_metrics ?? monitoring?.phaseFailures.map((p) => ({ phaseKey: p.current_phase, errorRate: 100, avgDurationMs: 0, count: p.count })) ?? [];

  return (
    <div className="min-h-full bg-muted/30">
      <div className="mx-auto max-w-[1600px] p-3 sm:p-4 lg:p-6">

        {/* Toast — identical to Inventory.tsx */}
        {toast && (
          <div className={`fixed left-1/2 top-4 z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-lg border px-4 py-3 text-center font-medium text-white shadow-lg sm:left-auto sm:right-4 sm:w-auto sm:max-w-none sm:translate-x-0 sm:px-6 ${toast.type === "success" ? "border-green-700 bg-green-600" : "border-red-700 bg-red-600"}`}>
            {toast.message}
          </div>
        )}

        {drawerTaskId && <TaskDetailDrawer taskId={drawerTaskId} onClose={() => setDrawerTaskId(null)} />}

        {/* Header */}
        <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Transport Monitoring</h1>
            <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
              {healthIcon(health)}
              <span className={`font-semibold ${health === "OPERATIONAL" ? "text-emerald-600 dark:text-emerald-400" : health === "DEGRADED" ? "text-destructive" : "text-muted-foreground"}`}>{health}</span>
              <span>·</span>
              <span>Last refreshed {ago(lastRefresh?.toISOString())}</span>
              {lastRefresh && <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => loadMonitoring(false)} className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground/90 shadow-sm transition-all hover:bg-muted/30">
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
            <button onClick={handleForceSync} disabled={syncing} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60">
              <Zap className={`h-4 w-4 ${syncing ? "animate-pulse" : ""}`} />
              {syncing ? "Syncing…" : "Force Sync"}
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /><span>{error}</span>
          </div>
        )}

        {/* KPI cards — same layout as Inventory stats row */}
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
          {([
            { label: "Total Tasks",     value: loading ? null : totalTasks,     icon: <Activity className="h-5 w-5" />,    valueClass: "text-foreground",                          iconClass: "text-muted-foreground",              sub: "all time" },
            { label: "Failed (24h)",    value: loading ? null : failedCount,    icon: <XCircle className="h-5 w-5" />,     valueClass: failedCount > 0 ? "text-destructive" : "text-foreground",  iconClass: failedCount > 0 ? "text-destructive" : "text-muted-foreground", sub: "navigation failures" },
            { label: "Completed (24h)", value: loading ? null : completedCount, icon: <CheckCircle2 className="h-5 w-5" />,valueClass: "text-emerald-600 dark:text-emerald-400",  iconClass: "text-emerald-500",                   sub: "successful" },
            { label: "Active Now",      value: loading ? null : activeCount,    icon: <Zap className="h-5 w-5" />,         valueClass: activeCount > 0 ? "text-sky-600 dark:text-sky-400" : "text-foreground", iconClass: activeCount > 0 ? "text-sky-500" : "text-muted-foreground", sub: `${throughput}/hr throughput` },
            { label: "Failure Rate",    value: loading ? null : (totalTasks > 0 ? `${Math.round((failedCount / totalTasks) * 100)}%` : "0%"), icon: <TrendingDown className="h-5 w-5" />, valueClass: failedCount > totalTasks * 0.5 ? "text-destructive" : "text-amber-600 dark:text-amber-400", iconClass: "text-amber-500", sub: "of all tasks" },
          ] as const).map(({ label, value, icon, valueClass, iconClass, sub }) => (
            <div key={label} className="rounded-lg border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{label}</p>
                <span className={iconClass}>{icon}</span>
              </div>
              {value === null ? <Skeleton className="h-9 w-16" /> : <p className={`text-3xl font-bold leading-none ${valueClass}`}>{value}</p>}
              <p className="mt-1.5 text-xs text-muted-foreground">{sub}</p>
            </div>
          ))}
        </div>

        {/* Middle 3-col section */}
        <div className="mb-6 grid gap-4 lg:grid-cols-3">

          {/* Recent failures */}
          <div className="rounded-lg border border-border bg-card shadow-sm lg:col-span-1">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="font-semibold text-foreground">Recent Failures</h2>
              <span className="rounded-md border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">{monitoring?.recentFailures.length ?? 0}</span>
            </div>
            <div className="divide-y divide-border">
              {loading
                ? Array(4).fill(0).map((_, i) => <div key={i} className="px-4 py-3"><Skeleton className="mb-2 h-4 w-3/4" /><Skeleton className="h-3 w-1/2" /></div>)
                : !monitoring?.recentFailures.length
                ? <EmptyState message="No failures recorded" />
                : monitoring.recentFailures.map((f) => (
                  <div key={f.task_id} className="group px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <button onClick={() => setDrawerTaskId(f.task_id)} className="flex-1 text-left">
                        <p className="font-mono text-xs font-semibold text-primary group-hover:underline">{f.task_id.split("-").slice(-2).join("-")}</p>
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <span className="font-medium text-sky-600 dark:text-sky-400">{f.pick_station_id ?? "?"}</span>
                          <Route className="h-3 w-3 shrink-0" />
                          <span className="font-medium text-emerald-600 dark:text-emerald-400">{f.drop_station_id ?? "?"}</span>
                        </div>
                        {f.error_message && <p className="mt-1 truncate text-xs text-muted-foreground">{f.error_message}</p>}
                      </button>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <p className="whitespace-nowrap text-xs text-muted-foreground">{ago(f.updated_at)}</p>
                        <button onClick={() => setExpandedFailure(expandedFailure === f.task_id ? null : f.task_id)} className="text-muted-foreground hover:text-foreground">
                          {expandedFailure === f.task_id ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    {expandedFailure === f.task_id && (
                      <div className="mt-2 grid grid-cols-2 gap-2 rounded-md bg-muted/40 p-2 text-xs">
                        {([ ["Robot", f.robot_id ?? "—"], ["Phase", f.current_phase ?? "—"], ["Start", ago(f.fms_started_at)], ["Duration", durMs(taskDuration(f))] ] as [string, string][]).map(([k, v]) => (
                          <div key={k}><p className="font-semibold uppercase tracking-wider text-muted-foreground">{k}</p><p className="mt-0.5 font-mono text-foreground">{v}</p></div>
                        ))}
                        <div className="col-span-2 mt-1"><button onClick={() => setDrawerTaskId(f.task_id)} className="text-xs font-medium text-primary hover:underline">View full detail →</button></div>
                      </div>
                    )}
                  </div>
                ))
              }
            </div>
          </div>

          {/* Phase metrics + station breakdown */}
          <div className="flex flex-col gap-4">
            <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
              <h2 className="mb-4 font-semibold text-foreground">Phase Error Rates</h2>
              {loading
                ? <div className="space-y-3">{Array(2).fill(0).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
                : phaseMetrics.length === 0
                ? <EmptyState message="No phase data" />
                : phaseMetrics.map((p) => (
                  <div key={p.phaseKey} className="mb-4 last:mb-0">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="font-mono text-xs text-muted-foreground">{p.phaseKey}</span>
                      <span className={`text-xs font-semibold ${p.errorRate > 50 ? "text-destructive" : p.errorRate > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`}>{p.errorRate.toFixed(1)}% error</span>
                    </div>
                    <MiniBar value={p.errorRate} max={100} colorClass={p.errorRate > 50 ? "bg-destructive" : p.errorRate > 0 ? "bg-amber-500" : "bg-emerald-500"} />
                    <p className="mt-1 text-xs text-muted-foreground">avg {durMs(p.avgDurationMs)} · {p.count} run{p.count !== 1 ? "s" : ""}</p>
                  </div>
                ))
              }
            </div>

            <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
              <h2 className="mb-4 font-semibold text-foreground">Failures by Pick Station</h2>
              {loading
                ? <div className="space-y-2">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-6" />)}</div>
                : stationEntries.length === 0
                ? <EmptyState message="No failures recorded" />
                : stationEntries.map(([station, count]) => (
                  <div key={station} className="mb-2 last:mb-0">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="font-mono text-xs text-muted-foreground">{station}</span>
                      <span className="text-xs font-semibold text-destructive">{count}</span>
                    </div>
                    <MiniBar value={count} max={stationMax} colorClass="bg-destructive" />
                  </div>
                ))
              }
            </div>
          </div>

          {/* Trend sparkline + robot fleet */}
          <div className="flex flex-col gap-4">
            <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
              <div className="mb-1 flex items-center justify-between">
                <h2 className="font-semibold text-foreground">Failure Trend</h2>
                <span className="text-xs text-muted-foreground">last 24 syncs</span>
              </div>
              <p className="mb-3 text-xs text-muted-foreground">Failed tasks per snapshot window</p>
              {loading ? <Skeleton className="h-12 w-full" /> : <ThroughputSparkline snapshots={snapshots} />}
              {snap && (
                <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-3">
                  <div><p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Failed 24h</p><p className="mt-0.5 text-xl font-bold text-destructive">{snap.failed_last_24h}</p></div>
                  <div><p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Throughput</p><p className="mt-0.5 text-xl font-bold text-foreground">{snap.throughput_per_hour}/hr</p></div>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-semibold text-foreground">Robot Fleet</h2>
                <Bot className="h-4 w-4 text-muted-foreground" />
              </div>
              {loading
                ? <Skeleton className="h-24" />
                : !monitoring?.robots.length
                ? <EmptyState message="No robots found" />
                : monitoring.robots.map((robot) => {
                  const tot = robot.completed_tasks + robot.failed_tasks;
                  const fp  = tot > 0 ? Math.round((robot.failed_tasks / tot) * 100) : 0;
                  return (
                    <div key={robot.robot_id} className="mb-4 last:mb-0 rounded-lg border border-border bg-background p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <div><p className="font-mono text-sm font-bold text-foreground">{robot.robot_id}</p><p className="text-xs text-muted-foreground">{ago(robot.last_seen_at)}</p></div>
                        <StatusBadge status={robot.active_tasks > 0 ? "ACTIVE" : "IDLE"} />
                      </div>
                      <div className="mb-2 grid grid-cols-3 gap-2 text-center">
                        {([ ["Active", robot.active_tasks, "text-sky-600 dark:text-sky-400"], ["Done", robot.completed_tasks, "text-emerald-600 dark:text-emerald-400"], ["Failed", robot.failed_tasks, "text-destructive"] ] as [string, number, string][]).map(([l, v, c]) => (
                          <div key={l}><p className={`text-lg font-bold ${c}`}>{v}</p><p className="text-xs text-muted-foreground">{l}</p></div>
                        ))}
                      </div>
                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">Failure rate</span>
                          <span className={`text-xs font-semibold ${fp > 50 ? "text-destructive" : "text-muted-foreground"}`}>{fp}%</span>
                        </div>
                        <MiniBar value={fp} max={100} colorClass="bg-destructive" />
                      </div>
                    </div>
                  );
                })
              }
            </div>
          </div>
        </div>

        {/* Tasks table */}
        <div className="rounded-lg border border-border bg-card shadow-sm">
          <div className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-semibold text-foreground">
              Transport Tasks
              {taskPagination && <span className="ml-2 font-mono text-sm font-normal text-muted-foreground">({taskPagination.total} total)</span>}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">Filter:</span>
              {([ ["All", ""], ["Failed", "FAILED"], ["Pending", "PENDING"], ["Completed", "COMPLETED"] ] as [string, string][]).map(([label, val]) => (
                <button key={val} onClick={() => { setTaskStatusFilter(val); setTaskPage(1); }}
                  className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-all ${taskStatusFilter === val
                    ? val === "FAILED" ? "border-destructive/40 bg-destructive/10 text-destructive"
                    : val === "PENDING" ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    : val === "COMPLETED" ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-muted text-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-muted/30 hover:text-foreground"}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left">
                  {["Task ID", "Status", "Route", "Robot", "Phase", "Created", "Duration", ""].map((h) => (
                    <th key={h} className="whitespace-nowrap px-4 py-2.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tasksLoading
                  ? Array(5).fill(0).map((_, i) => <tr key={i}><td colSpan={8} className="px-4 py-3"><Skeleton className="h-5 w-full" /></td></tr>)
                  : tasks.length === 0
                  ? <tr><td colSpan={8} className="py-12 text-center text-sm text-muted-foreground">No tasks match your filter</td></tr>
                  : tasks.map((task) => {
                    const dur = taskDuration(task);
                    return (
                      <tr key={task.task_id} className={`transition-colors hover:bg-muted/20 ${task.status === "FAILED" ? "bg-destructive/[0.03]" : task.status === "PENDING" ? "bg-amber-500/[0.03]" : task.status === "COMPLETED" ? "bg-primary/[0.03]" : ""}`}>
                        <td className="px-4 py-3"><span className="font-mono text-xs font-semibold text-primary">{task.task_id.split("-").slice(-2).join("-")}</span></td>
                        <td className="px-4 py-3"><StatusBadge status={task.status} /></td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 font-mono text-xs font-semibold text-sky-600 dark:text-sky-300">{task.pick_station_id ?? "—"}</span>
                            <Route className="h-3 w-3 shrink-0 text-muted-foreground" />
                            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-300">{task.drop_station_id ?? "—"}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3"><span className="font-mono text-xs text-muted-foreground">{task.robot_id ?? "—"}</span></td>
                        <td className="px-4 py-3"><span className={`font-mono text-xs ${task.current_phase && task.status === "FAILED" ? "text-destructive" : "text-muted-foreground"}`}>{task.current_phase ?? "—"}</span></td>
                        <td className="px-4 py-3">
                          <div><p className="text-xs font-medium text-foreground">{fmtTime(task.fms_created_at)}</p><p className="text-xs text-muted-foreground">{ago(task.fms_created_at)}</p></div>
                        </td>
                        <td className="px-4 py-3"><span className={`font-mono text-xs ${dur && dur > 30000 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"}`}>{durMs(dur)}</span></td>
                        <td className="px-4 py-3">
                          <button onClick={() => setDrawerTaskId(task.task_id)} className="flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1 text-xs font-medium text-muted-foreground transition-all hover:border-primary/40 hover:bg-primary/10 hover:text-primary">
                            Detail <ChevronRight className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                }
              </tbody>
            </table>
          </div>

          {/* Pagination — identical to Inventory.tsx */}
          {taskPagination && taskPagination.totalPages > 1 && (
            <div className="flex flex-col gap-3 border-t border-border p-4 lg:flex-row lg:items-center lg:justify-between">
              <p className="text-sm text-muted-foreground">
                Page <strong className="text-foreground">{taskPagination.page}</strong> of <strong className="text-foreground">{taskPagination.totalPages}</strong>
                {" · "}<strong className="text-foreground">{taskPagination.total}</strong> tasks
              </p>
              <div className="flex items-center gap-2">
                <button onClick={() => setTaskPage(1)} disabled={!taskPagination.hasPrev} className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground/90 shadow-sm transition-all hover:bg-muted/30 disabled:cursor-not-allowed disabled:opacity-50">First</button>
                <button onClick={() => setTaskPage((p) => p - 1)} disabled={!taskPagination.hasPrev} className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground/90 shadow-sm transition-all hover:bg-muted/30 disabled:cursor-not-allowed disabled:opacity-50">← Prev</button>
                <div className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{taskPagination.page} / {taskPagination.totalPages}</div>
                <button onClick={() => setTaskPage((p) => p + 1)} disabled={!taskPagination.hasNext} className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground/90 shadow-sm transition-all hover:bg-muted/30 disabled:cursor-not-allowed disabled:opacity-50">Next →</button>
                <button onClick={() => setTaskPage(taskPagination.totalPages)} disabled={!taskPagination.hasNext} className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground/90 shadow-sm transition-all hover:bg-muted/30 disabled:cursor-not-allowed disabled:opacity-50">Last</button>
              </div>
            </div>
          )}
        </div>

        {/* Status breakdown — clickable pills filter the table */}
        {!loading && monitoring && (
          <div className="mt-4 rounded-lg border border-border bg-card p-4 shadow-sm">
            <h2 className="mb-3 font-semibold text-foreground">Status Breakdown</h2>
            <div className="flex flex-wrap gap-3">
              {monitoring.statusSummary.map(({ status, count }) => (
                <button key={status} onClick={() => { setTaskStatusFilter(status); setTaskPage(1); }} className={`flex items-center gap-2.5 rounded-lg border px-4 py-2.5 transition-all hover:shadow-md ${statusBadgeClass(status)}`}>
                  <span className="text-2xl font-bold">{count}</span>
                  <div className="text-left">
                    <p className="text-xs font-semibold uppercase tracking-wide">{status}</p>
                    <p className="text-xs opacity-70">{totalTasks > 0 ? `${Math.round((count / totalTasks) * 100)}%` : "0%"}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

      </div>
      <style>{`@keyframes slideInRight { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }`}</style>
    </div>
  );
}
