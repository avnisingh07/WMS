const PRODUCTION_API = "http://10.74.77.26:8000/api/production";

export interface ProductionTaskPayload {
  task_id: string;
  action: string;
  target: { pickStationId: string; dropStationId: string };
  priority: number;
}

export interface TaskResponsePayload {
  task_id: string;
  station: string;
  robotName: string;
  robotId: string;
  status: string;
  message?: string;
}

export const checkProductionFMSHealth = async (): Promise<"online" | "offline"> => {
  try {
    const res = await fetch(`${PRODUCTION_API}/health/fms`);
    const data = await res.json();
    return data.status === "OK" ? "online" : "offline";
  } catch {
    return "offline";
  }
};

export const createProductionTask = async (task: ProductionTaskPayload) => {
  const res = await fetch(`${PRODUCTION_API}/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(task),
  });

  if (!res.ok) {
    throw new Error(await res.text());
  }

  return res.json();
};

export const sendProductionActionToFMS = async (task: ProductionTaskPayload) => {
  const res = await fetch(`${PRODUCTION_API}/tasks/execute`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(task),
  });

  if (!res.ok) {
    throw new Error(await res.text());
  }

  return res.json();
};

export const saveProductionTaskResponse = async (response: TaskResponsePayload) => {
  const res = await fetch(`${PRODUCTION_API}/response`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ response }),
  });

  if (!res.ok) {
    throw new Error(await res.text());
  }
};

export const fetchProductionInventory = async (page = 1, limit = 25) => {
  const res = await fetch(`${PRODUCTION_API}/inventory?page=${page}&limit=${limit}`);
  if (!res.ok) {
    throw new Error(await res.text());
  }
  const json = await res.json();
  return {
    rows: json.data ?? [],
    total: json.total ?? 0,
    page: json.page ?? page,
    pageSize: json.pageSize ?? limit,
  };
};

export const fetchProductionMonitoring = async () => {
  const res = await fetch(`${PRODUCTION_API}/monitoring`);
  if (!res.ok) {
    throw new Error(await res.text());
  }
  return res.json();
};


// ─── Transport monitoring types ───────────────────────────────────────────────
 
export type SystemHealth = "OPERATIONAL" | "DEGRADED" | "IDLE" | "UNKNOWN";
 
export type TransportStatusSummaryRow = { status: string; count: number };
 
export type TransportPhaseFailureRow = { current_phase: string; count: number };
 
export type TransportRobotRow = {
  robot_id: string;
  active_tasks: number;
  completed_tasks: number;
  failed_tasks: number;
  success_rate: number;
  last_seen_at: string | null;
};
 
export type TransportRecentFailure = {
  task_id: string;
  status: string;
  current_phase: string | null;
  error_message: string | null;
  pick_station_id: string | null;
  drop_station_id: string | null;
  robot_id: string | null;
  fms_started_at: string | null;
  fms_completed_at: string | null;
  updated_at: string;
};
 
export type TransportLatestSnapshot = {
  total_tasks: number;
  active_count: number;
  completed_last_24h: number;
  failed_last_24h: number;
  throughput_per_hour: number;
  phase_metrics: Array<{
    phaseKey: string;
    avgDurationMs: number;
    errorRate: number;
    count: number;
  }> | null;
  status_breakdown: TransportStatusSummaryRow[] | null;
  recent_failures: Array<{
    taskId: string;
    message: string;
    timestamp: string;
    phaseKey?: string;
  }> | null;
  captured_at: string;
};
 
export type TransportMonitoringData = {
  statusSummary: TransportStatusSummaryRow[];
  phaseFailures: TransportPhaseFailureRow[];
  robots: TransportRobotRow[];
  recentFailures: TransportRecentFailure[];
  latestSnapshot: TransportLatestSnapshot | null;
};
 
export type TransportTask = {
  task_id: string;
  status: string;
  progress: number;
  robot_id: string | null;
  pick_station_id: string | null;
  drop_station_id: string | null;
  priority: number;
  current_phase: string | null;
  retry_count: number;
  error_message: string | null;
  fms_created_at: string | null;
  fms_started_at: string | null;
  fms_completed_at: string | null;
  synced_at: string;
  updated_at: string;
};
 
export type TransportTaskEvent = {
  task_id: string;
  event_type: string;
  phase_key: string | null;
  from_status: string | null;
  to_status: string | null;
  message: string | null;
  triggered_by: string | null;
  occurred_at: string;
};
 
export type TransportTaskDetail = TransportTask & { events: TransportTaskEvent[] };
 
export type TransportSnapshotRow = TransportLatestSnapshot & { id: number };
 
export type TransportPagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
};
 
// ─── Transport API base (same host, different path) ───────────────────────────
 
const TRANSPORT_API = `${PRODUCTION_API}/transport`;
 
// ─── Transport API functions ──────────────────────────────────────────────────
 
export const fetchTransportMonitoring = async (): Promise<TransportMonitoringData> => {
  const res = await fetch(`${TRANSPORT_API}/monitoring`);
  if (!res.ok) throw new Error(await res.text());
  const json = await res.json();
  if (json.status === "error") throw new Error(json.message);
  return json.data;
};
 
export const fetchTransportTasks = async (
  page = 1,
  limit = 15,
  status?: string
): Promise<{ data: TransportTask[]; pagination: TransportPagination }> => {
  const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) qs.set("status", status);
  const res = await fetch(`${TRANSPORT_API}/tasks?${qs}`);
  if (!res.ok) throw new Error(await res.text());
  const json = await res.json();
  if (json.status === "error") throw new Error(json.message);
  return { data: json.data, pagination: json.pagination };
};
 
export const fetchTransportTaskDetail = async (
  taskId: string
): Promise<TransportTaskDetail> => {
  const res = await fetch(`${TRANSPORT_API}/tasks/${encodeURIComponent(taskId)}`);
  if (!res.ok) throw new Error(await res.text());
  const json = await res.json();
  if (json.status === "error") throw new Error(json.message);
  return json.data;
};
 
export const fetchTransportSnapshots = async (
  limit = 24
): Promise<TransportSnapshotRow[]> => {
  const res = await fetch(`${TRANSPORT_API}/snapshots?limit=${limit}`);
  if (!res.ok) throw new Error(await res.text());
  const json = await res.json();
  if (json.status === "error") throw new Error(json.message);
  return json.data;
};
 
export const fetchTransportStatistics = async () => {
  const res = await fetch(`${TRANSPORT_API}/statistics`);
  if (!res.ok) throw new Error(await res.text());
  const json = await res.json();
  if (json.status === "error") throw new Error(json.message);
  return json.data;
};
 
export const triggerTransportSync = async (): Promise<void> => {
  const res = await fetch(`${TRANSPORT_API}/sync`, { method: "POST" });
  if (!res.ok) throw new Error(await res.text());
  const json = await res.json();
  if (json.status === "error") throw new Error(json.message);
};
 