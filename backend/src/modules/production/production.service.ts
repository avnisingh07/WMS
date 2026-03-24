import { linkFmsTaskId } from "./production.repository";
import { createActionLog } from "../logs/log.repository";
import {
  createProductionTaskRecord,
  fetchProductionInventory,
  fetchProductionMonitoring,
  saveProductionResponse,
  updateProductionTaskStatus,
  updateProductionTaskStatusByFmsId,
  fetchAllTransportRobotStats,
  fetchLatestTransportSnapshot,
  fetchTransportMonitoringSummary,
  fetchTransportRobotStatsById,
  fetchTransportSnapshots,
  fetchTransportStatistics,
  fetchTransportTaskById,
  fetchTransportTaskEvents,
  fetchTransportTasks,
  insertTransportSnapshot,
  insertTransportTaskEvent,
  upsertTransportRobotStats,
  upsertTransportTask,
  
} from "./production.repository";
//import { PRODUCTION_TASK_LIFECYCLE } from "./production.lifecycle";

interface FMSResponseInput {
  task_id: string;
  station: string;
  robotName: string;
  robotId?: string | null;
  status: string;
  message?: string;
}

const FMS_API_BASE =
  process.env.FMS_API_URL || "http://10.74.77.26:8056";

const FMS_TRANSPORT_URL =
  process.env.FMS_TRANSPORT_URL ||
  `${FMS_API_BASE}/api/v1/transport`;

const FMS_DASHBOARD_URL = 
  `${FMS_API_BASE}/api/v1/transport/dashboard/overview`;
const TRANSPORT_TASKS_URL      = `${FMS_TRANSPORT_URL}/dashboard/tasks`;
const TRANSPORT_ROBOTS_URL     = `${FMS_TRANSPORT_URL}/dashboard/robots`;

const normalizeTransportStatus = (status?: string | null): string => {
  const raw = (status ?? "").toUpperCase();
  if (!raw) return "PENDING";
  if (raw.includes("COMPLETED") || raw.includes("SUCCEEDED") || raw.includes("DONE")) return "COMPLETED";
  if (raw.includes("CANCELLED") || raw.includes("CANCELED")) return "CANCELLED";
  if (raw.includes("FAILED") || raw.includes("ERROR") || raw.includes("ABORTED")) return "FAILED";
  if (raw.includes("STOPPED")) return "STOPPED";
  if (raw.includes("PENDING") || raw.includes("QUEUED")) return "PENDING";
  if (raw.includes("NAVIGATING") || raw.includes("MOVING") || raw.includes("ACTIVE") || raw.includes("IN_PROGRESS")) {
    return "IN_PROGRESS";
  }
  if (raw.includes("ASSIGNED")) return "ASSIGNED";
  return raw;
};

const tryParseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const firstNonEmpty = (...values: unknown[]): string | undefined => {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return undefined;
};

const normalizeDispatchResponse = (raw: unknown): unknown => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return raw;
  }

  const root = raw as Record<string, any>;
  const nested = root.data && typeof root.data === "object" ? (root.data as Record<string, any>) : {};

  const robotSource =
    root.robot ??
    nested.robot ??
    root.robotInfo ??
    nested.robotInfo ??
    root.robot_info ??
    nested.robot_info;
  const robotObj = robotSource && typeof robotSource === "object" ? (robotSource as Record<string, any>) : null;
  const robotScalar =
    typeof robotSource === "string" || typeof robotSource === "number" ? robotSource : undefined;

  return {
    ...root,
    robotName:
      firstNonEmpty(
        root.robotName,
        root.robot_name,
        nested.robotName,
        nested.robot_name,
        robotObj?.name,
        robotObj?.robotName,
        robotObj?.robot_name
      ) || null,
    robotId:
      firstNonEmpty(
        root.robotId,
        root.robot_id,
        nested.robotId,
        nested.robot_id,
        robotObj?.id,
        robotObj?.robotId,
        robotObj?.robot_id,
        robotScalar
      ) || null,
    status:
      firstNonEmpty(root.status, root.task_status, root.state, nested.status, nested.task_status, nested.state) ||
      null,
    message: firstNonEmpty(root.message, root.detail, nested.message, nested.detail) || root.message || null,
  };
};

/* ============================================================
   1️⃣ CREATE + DISPATCH PRODUCTION TASK
============================================================ */

export const executeProductionTaskViaFms = async (payload: {
  task_id: string;
  action?: string;
  target: { pickStationId?: string; dropStationId?: string };
  priority?: number;
}) => {
  const pickStationId = payload.target?.pickStationId;
  const dropStationId = payload.target?.dropStationId;

  if (!payload.task_id || !pickStationId || !dropStationId) {
    throw new Error("Invalid production execute payload: task_id, pickStationId and dropStationId are required");
  }

  const response = await fetch(FMS_TRANSPORT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json",
      "x-api-key": process.env.FMS_API_KEY as string,
     },
    body: JSON.stringify({ pickStationId, dropStationId }),
  });

  const responseText = await response.text();
  const responseBody = tryParseJson(responseText);

  if (!response.ok) {
    await updateProductionTaskStatus(payload.task_id, "FAILED");
    const err = new Error("FMS rejected production task");
    (err as any).status = response.status;
    (err as any).details = responseBody;
    throw err;
  }

  const normalized = normalizeDispatchResponse(responseBody) as any;

  // ✅ Extract FMS's taskId — check all common field names
  const fmsTaskId =
    normalized?.taskId ??
    normalized?.task_id ??
    normalized?.data?.taskId ??
    normalized?.data?.task_id ??
    null;

  // ✅ Link FMS taskId to WMS row + set status to PENDING
  await linkFmsTaskId(payload.task_id, fmsTaskId, "PENDING");

  await createActionLog({
  task_id: payload.task_id,
  action: payload.action ?? "MOVE",
  status: "PENDING",
  source: "FMS",
  message: `Dispatched to FMS. FMS taskId: ${fmsTaskId ?? "unknown"}`,
  pick_station: pickStationId,
  drop_station: dropStationId,
  fms_task_id: fmsTaskId
});

  return { statusCode: response.status, body: normalized };
};



/* ============================================================
   2️⃣ MARK TASK ACCEPTED (Optional explicit FMS acknowledgment)
============================================================ */

export const markProductionTaskAccepted = async (task_id: string) => {
  if (!task_id) {
    throw new Error("task_id required");
  }

  const task = await updateProductionTaskStatus(task_id, "ACCEPTED");

  await createActionLog({
  task_id,
  action: "PICK_DROP",
  status: "ACCEPTED",
  source: "FMS",
  message: "Production task accepted",
  pick_station: null,
  drop_station: null,
});

  return task;
};

/* ============================================================
   3️⃣ FMS HEALTH CHECK
============================================================ */

export const getProductionFmsHealth = async () => {
  const response = await fetch(`${FMS_API_BASE}/api/v1/health`);
  const responseText = await response.text();

  return {
    statusCode: response.status,
    body: tryParseJson(responseText),
  };
};

/* ============================================================
   4️⃣ FMS CALLBACK VALIDATION + SAVE
============================================================ */

export const validateAndSaveProductionResponse = async (
  payload: FMSResponseInput
) => {
  const requiredFields: Array<keyof FMSResponseInput> = [
    "task_id",
    "station",
    "robotName",
    "status",
  ];

  const missing = requiredFields.filter(
    (field) => !payload[field]
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing required fields: ${missing.join(", ")}`
    );
  }

  /* Persist callback */
  const saved = await saveProductionResponse(payload);

  await createActionLog({
  task_id: payload.task_id,
  action: "PICK_DROP",
  status: payload.status,
  source: "FMS",
  message: payload.message ?? "FMS status update",
  pick_station: payload.station,
  drop_station: null,
});

  return saved;
};

/* ============================================================
   5️⃣ PRODUCTION INVENTORY (ISOLATED)
============================================================ */

export const getProductionInventoryPage = (
  page: number,
  limit: number
) => {
  return fetchProductionInventory(page, limit);
};

/* ============================================================
   6️⃣ PRODUCTION MONITORING SNAPSHOT (ISOLATED)
============================================================ */

// export const getProductionMonitoringSnapshot = async () => {
//   const data = await fetchProductionMonitoring();

//   return {
//     ...data,
//     lifecycleStates: [...PRODUCTION_TASK_LIFECYCLE],
//   };
// };

export const createProductionTask = async (payload: {
  task_id: string;
  action?: string;
  target: { pickStationId: string; dropStationId: string };  // ← matches frontend shape
  priority?: number;
}) => {
  const pickStationId = payload.target?.pickStationId;
  const dropStationId = payload.target?.dropStationId;

  if (!payload.task_id || !pickStationId || !dropStationId) {
    throw new Error(
      "Invalid production payload: task_id, pickStationId and dropStationId are required"
    );
  }

  return createProductionTaskRecord({
    task_id: payload.task_id,
    action: payload.action ?? "MOVE",
    pickStationId,
    dropStationId,
    priority: payload.priority ?? 1,
  });
};

export const syncFmsTaskStatuses = async (): Promise<void> => {
  let overviewRes: globalThis.Response;

  try {
    overviewRes = await fetch(FMS_DASHBOARD_URL);
  } catch {
    // FMS unreachable — skip silently, try again next interval
    return;
  }

  if (!overviewRes.ok) return;

  const overviewJson = await overviewRes.json();
  const activeTasks: Array<{
    taskId: string;
    status: string;
    robotId?: string;
  }> = overviewJson?.data?.activeTasks ?? [];

  for (const task of activeTasks) {
    await updateProductionTaskStatusByFmsId(
      task.taskId,
      normalizeTransportStatus(task.status),
      task.robotId ?? null
    );
  }

  // Also sync latest task list so recently completed/cancelled tasks
  // (which may disappear from activeTasks) are reflected in WMS quickly.
  const latestTasks = await safeFetch(`${TRANSPORT_TASKS_URL}?page=1&limit=50`);
  const items: Array<{ taskId?: string; status?: string; robotId?: string }> = latestTasks?.items ?? [];

  for (const task of items) {
    if (!task?.taskId || !task?.status) continue;
    await updateProductionTaskStatusByFmsId(
      task.taskId,
      normalizeTransportStatus(task.status),
      task.robotId ?? null
    );
  }
};

const safeFetch = async (url: string): Promise<any | null> => {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
};
 
const fetchAllTaskPages = async (): Promise<any[]> => {
  const first = await safeFetch(`${TRANSPORT_TASKS_URL}?page=1&limit=50`);
  if (!first?.items) return [];
 
  const totalPages: number = first.pagination?.totalPages ?? 1;
  let items: any[] = [...first.items];
 
  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        safeFetch(`${TRANSPORT_TASKS_URL}?page=${i + 2}&limit=50`)
      )
    );
    for (const page of rest) {
      if (page?.items) items = items.concat(page.items);
    }
  }
 
  return items;
};
 
/* ─────────────────────────────────────────────────────────────────────────────
   Sync: overview  →  transport_snapshots
───────────────────────────────────────────────────────────────────────────── */
 
const syncOverviewSnapshot = async (): Promise<void> => {
  const json = await safeFetch(FMS_TRANSPORT_URL);
  if (!json?.data) return;
 
  const d = json.data;
 
  await insertTransportSnapshot({
    total_tasks:         d.totalTasks         ?? 0,
    active_count:        d.activeCount         ?? 0,
    completed_last_24h:  d.completedLast24h    ?? 0,
    failed_last_24h:     d.failedLast24h       ?? 0,
    throughput_per_hour: d.throughputPerHour   ?? 0,
    status_breakdown:    d.byStatus            ?? [],
    phase_metrics:       d.phaseMetrics        ?? [],
    recent_failures:     d.recentFailures      ?? [],
    fms_generated_at:    d.generatedAt         ?? null,
  });
};
 
/* ─────────────────────────────────────────────────────────────────────────────
   Sync: task list  →  transport_tasks
───────────────────────────────────────────────────────────────────────────── */
 
const syncTaskList = async (): Promise<void> => {
  const tasks = await fetchAllTaskPages();
  for (const t of tasks) {
    await upsertTransportTask({
      task_id:          t.taskId,
      status:           t.status,
      progress:         t.progress       ?? 0,
      robot_id:         t.robotId        ?? null,
      pick_station_id:  t.pickStationId  ?? null,
      drop_station_id:  t.dropStationId  ?? null,
      priority:         t.priority       ?? 5,
      current_phase:    t.currentPhase   ?? null,
      retry_count:      t.retryCount     ?? 0,
      fms_created_at:   t.createdAt      ?? null,
      fms_started_at:   t.startedAt      ?? null,
      fms_completed_at: t.completedAt    ?? null,
    });

    if (t.taskId && t.status) {
      await updateProductionTaskStatusByFmsId(
        t.taskId,
        normalizeTransportStatus(t.status),
        t.robotId ?? null
      );
    }
  }
};
 
/* ─────────────────────────────────────────────────────────────────────────────
   Sync: task detail + events for one task  →  transport_tasks + transport_task_events
───────────────────────────────────────────────────────────────────────────── */
 
const syncTaskDetail = async (fmsTaskId: string): Promise<void> => {
  const json = await safeFetch(`${TRANSPORT_TASKS_URL}/${fmsTaskId}`);
  if (!json?.data) return;
 
  const d = json.data;
 
  await upsertTransportTask({
    task_id:          d.taskId,
    status:           d.status,
    progress:         d.progress             ?? 0,
    robot_id:         d.robotId              ?? null,
    pick_station_id:  d.pickStationId        ?? null,
    drop_station_id:  d.dropStationId        ?? null,
    priority:         d.priority             ?? 5,
    current_phase:    d.currentPhase         ?? null,
    retry_count:      d.metrics?.retryCount  ?? 0,
    error_message:    d.errorMessage         ?? null,
    graph_id:         d.graphId              ?? null,
    fms_created_at:   d.createdAt            ?? null,
    fms_started_at:   d.startedAt            ?? null,
    fms_completed_at: d.completedAt          ?? null,
  });
 
  for (const ev of (d.events ?? [])) {
    await insertTransportTaskEvent({
      task_id:      d.taskId,
      event_type:   ev.eventType,
      phase_key:    ev.phaseKey    ?? null,
      from_status:  ev.fromStatus  ?? null,
      to_status:    ev.toStatus    ?? null,
      message:      ev.message     ?? null,
      triggered_by: ev.triggeredBy ?? null,
      occurred_at:  ev.timestamp,
    });
  }
};
 
/* ─────────────────────────────────────────────────────────────────────────────
   Sync: robot stats  →  transport_robot_stats
───────────────────────────────────────────────────────────────────────────── */
 
const syncRobotStats = async (): Promise<void> => {
  // Get distinct robot IDs from tasks already in local DB
  const { wmsDbPool: pool } = await import("../../shared/infrastructure/db");
  const res = await pool.query(
    `SELECT DISTINCT robot_id FROM transport_tasks WHERE robot_id IS NOT NULL;`
  );
  const robotIds: string[] = res.rows.map((r: any) => r.robot_id);
 
  for (const robotId of robotIds) {
    const json = await safeFetch(`${TRANSPORT_ROBOTS_URL}/${robotId}`);
    if (!json?.data) continue;
 
    const d = json.data;
    const lastTask = d.recentTasks?.[0] ?? null;
 
    await upsertTransportRobotStats({
      robot_id:         d.robotId,
      active_tasks:     d.activeTasks    ?? 0,
      completed_tasks:  d.completedTasks ?? 0,
      failed_tasks:     d.failedTasks    ?? 0,
      success_rate:     d.successRate    ?? 0,
      last_task_id:     lastTask?.taskId   ?? null,
      last_task_status: lastTask?.status   ?? null,
      last_seen_at:     lastTask?.createdAt ?? null,
    });
  }
};
 
/* ─────────────────────────────────────────────────────────────────────────────
   syncTransportData — called by server.ts setInterval every 30 s
───────────────────────────────────────────────────────────────────────────── */
 
export const syncTransportData = async (): Promise<void> => {
  // 1. Snapshot overview metrics
  await syncOverviewSnapshot();
 
  // 2. Upsert all tasks from the task list endpoint
  await syncTaskList();
 
  // 3. Fetch full detail + events only for FAILED tasks
  //    (most valuable for monitoring; avoids unnecessary calls for healthy tasks)
  const { rows: failedTasks } = await fetchTransportTasks({
    page: 1, limit: 100, status: "FAILED",
  });
  for (const task of failedTasks) {
    await syncTaskDetail(task.task_id);
  }
 
  // 4. Sync robot stats
  await syncRobotStats();
};
 
/* ─────────────────────────────────────────────────────────────────────────────
   READ functions — all serve from local DB, no FMS calls
───────────────────────────────────────────────────────────────────────────── */
 
export const getTransportTasks = (opts: {
  page: number;
  limit: number;
  status?: string;
  robot_id?: string;
}) => fetchTransportTasks(opts);
 
export const getTransportTaskDetail = async (task_id: string) => {
  const [task, events] = await Promise.all([
    fetchTransportTaskById(task_id),
    fetchTransportTaskEvents(task_id),
  ]);
  if (!task) return null;
  return { ...task, events };
};
 
export const getTransportMonitoring    = () => fetchTransportMonitoringSummary();
export const getTransportSnapshots     = (limit?: number) => fetchTransportSnapshots(limit);
export const getLatestTransportSnapshot = () => fetchLatestTransportSnapshot();
export const getTransportRobots        = () => fetchAllTransportRobotStats();
export const getTransportRobot         = (robot_id: string) => fetchTransportRobotStatsById(robot_id);
export const getTransportStatistics    = () => fetchTransportStatistics();
