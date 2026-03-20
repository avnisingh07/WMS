/**
 * Production Task Repository
 *
 * Responsibilities:
 * 1. Create WMS production task records
 * 2. Map WMS task IDs to FMS task IDs
 * 3. Update snapshot state from FMS responses
 * 4. Insert lifecycle events into wms_action_logs
 * 5. Fetch inventory data for UI
 * 6. Provide monitoring summaries
 */

import { wmsDbPool } from "../../shared/infrastructure/db";

/* ---------------------------------------------------------
   Types
--------------------------------------------------------- */

interface FMSResponseInput {
  task_id: string;     // can be WMS task id OR FMS task id
  station: string;
  robotName: string;
  robotId?: string | null;
  status: string;
  message?: string;
}

interface FMSEvent {
  eventType: string;
  fromStatus?: string;
  toStatus?: string;
  phaseKey?: string;
  message?: string;
  triggeredBy: string;
  timestamp: string;
}

interface FMSLifecyclePayload {
  taskId: string;        // FMS task id
  status: string;
  pickStationId: string;
  dropStationId: string;
  robotId: string | null;
  robotName?: string | null;
  events: FMSEvent[];
}

const TERMINAL_STATUSES = [
  "COMPLETED",
  "FAILED",
  "CANCELLED",
  "ERROR",
  "ABORTED",
  "STOPPED",
] as const;

const TERMINAL_STATUS_SQL = TERMINAL_STATUSES.map((s) => `'${s}'`).join(", ");

/* =========================================================================
   TRANSPORT MONITORING — Types
========================================================================= */
 
interface TransportTaskUpsertInput {
  task_id: string;
  status: string;
  progress: number;
  robot_id?: string | null;
  pick_station_id?: string | null;
  drop_station_id?: string | null;
  priority?: number;
  current_phase?: string | null;
  retry_count?: number;
  error_message?: string | null;
  graph_id?: string | null;
  fms_created_at?: string | null;
  fms_started_at?: string | null;
  fms_completed_at?: string | null;
}
 
interface TransportTaskEventInput {
  task_id: string;
  event_type: string;
  phase_key?: string | null;
  from_status?: string | null;
  to_status?: string | null;
  message?: string | null;
  triggered_by?: string | null;
  occurred_at: string;
}
 
interface TransportSnapshotInput {
  total_tasks: number;
  active_count: number;
  completed_last_24h: number;
  failed_last_24h: number;
  throughput_per_hour: number;
  status_breakdown: Array<{ status: string; count: number }>;
  phase_metrics: Array<{
    phaseKey: string;
    avgDurationMs: number;
    errorRate: number;
    count: number;
  }>;
  recent_failures: Array<{
    taskId: string;
    message: string;
    timestamp: string;
    phaseKey?: string;
  }>;
  fms_generated_at: string | null;
}
 
interface TransportRobotStatsInput {
  robot_id: string;
  active_tasks: number;
  completed_tasks: number;
  failed_tasks: number;
  success_rate: number;
  last_task_id?: string | null;
  last_task_status?: string | null;
  last_seen_at?: string | null;
}
/* ---------------------------------------------------------
   Utility: Parse station pair
--------------------------------------------------------- */

const parseStationPair = (station: string) => {
  const [pick, drop] = station.split("->").map((s) => s.trim());

  if (pick && drop) {
    return { pickStation: pick, dropStation: drop };
  }

  const fallback = station?.trim() || "UNKNOWN";
  return { pickStation: fallback, dropStation: fallback };
};

/* ---------------------------------------------------------
   Create WMS production task
--------------------------------------------------------- */

export const createProductionTaskRecord = async (payload: {
  task_id: string;
  action: string;
  pickStationId: string;
  dropStationId: string;
  priority: number;
}) => {

  const result = await wmsDbPool.query(
    `
    INSERT INTO wms_production_tasks
      (task_id, pick_station, drop_station, robot_name, status, message)
    VALUES ($1,$2,$3,'UNKNOWN','CREATED',$4)
    RETURNING *;
    `,
    [
      payload.task_id,
      payload.pickStationId,
      payload.dropStationId,
      `Action=${payload.action}; Priority=${payload.priority}`
    ]
  );

  return result.rows[0];
};

/* ---------------------------------------------------------
   Update snapshot status by WMS task id
--------------------------------------------------------- */

export const updateProductionTaskStatus = async (
  task_id: string,
  status: string
) => {

  const result = await wmsDbPool.query(
    `
    UPDATE wms_production_tasks
    SET status = CASE
          WHEN status IN (${TERMINAL_STATUS_SQL}) THEN status
          ELSE $2
        END,
        updated_at = NOW()
    WHERE task_id = $1
    RETURNING *;
    `,
    [task_id, status]
  );

  return result.rows[0];
};

/* ---------------------------------------------------------
   Save response from FMS or robot
--------------------------------------------------------- */

export const saveProductionResponse = async (payload: FMSResponseInput) => {

  const result = await wmsDbPool.query(
    `
    UPDATE wms_production_tasks
    SET
      robot_name = COALESCE(NULLIF($2,''), robot_name),
      robot_id   = COALESCE(NULLIF($5,''), robot_id),
      status     = CASE
          WHEN status IN (${TERMINAL_STATUS_SQL}) THEN status
          ELSE $3
        END,
      message    = CASE
          WHEN status IN (${TERMINAL_STATUS_SQL}) THEN message
          ELSE $4
        END,
      updated_at = NOW()
    WHERE fms_task_id = $1
       OR task_id     = $1
    RETURNING *;
    `,
    [
      payload.task_id,
      payload.robotName,
      payload.status,
      payload.message ?? null,
      payload.robotId ?? null
    ]
  );

  return result.rows[0];
};

/* ---------------------------------------------------------
   Insert lifecycle log (deduplicated)
--------------------------------------------------------- */

export const insertActionLog = async (payload: {
  task_id: string;
  fms_task_id?: string;
  action: string;
  status: string;
  source: string;
  message?: string;
  robot_name?: string;
  pick_station?: string;
  drop_station?: string;
  created_at: string;
}) => {

  await wmsDbPool.query(
    `
    INSERT INTO wms_action_logs
    (
      task_id,
      fms_task_id,
      action,
      status,
      source,
      message,
      robot_name,
      pick_station,
      drop_station,
      created_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    ON CONFLICT (task_id, action, created_at)
    DO NOTHING;
    `,
    [
      payload.task_id,
      payload.fms_task_id ?? null,
      payload.action,
      payload.status,
      payload.source,
      payload.message ?? null,
      payload.robot_name ?? null,
      payload.pick_station ?? null,
      payload.drop_station ?? null,
      payload.created_at
    ]
  );
};

/* ---------------------------------------------------------
   Resolve WMS task id using FMS task id
--------------------------------------------------------- */

export const resolveWmsTaskId = async (fmsTaskId: string) => {

  const result = await wmsDbPool.query(
    `
    SELECT task_id
    FROM wms_production_tasks
    WHERE fms_task_id = $1
    `,
    [fmsTaskId]
  );
  if (!result.rows[0]) {
  console.warn(
    `[Lifecycle Sync] Skipping unknown FMS task ${fmsTaskId}`
  );
  return null;
}

  return result.rows[0].task_id;
};

/* ---------------------------------------------------------
   Lifecycle ingestion (FMS → WMS)
--------------------------------------------------------- */

export const ingestFmsLifecycle = async (task: FMSLifecyclePayload) => {

  const wmsTaskId = await resolveWmsTaskId(task.taskId);
  if (!wmsTaskId) {
  return; // skip lifecycle ingestion
  }
  await updateProductionTaskStatusByFmsId(
    task.taskId,
    task.status,
    task.robotId,
    task.robotName ?? null
  );

  for (const event of task.events) {

    await insertActionLog({
      task_id: wmsTaskId,
      fms_task_id: task.taskId,
      action: event.eventType,
      status: event.toStatus ?? task.status,
      source: event.triggeredBy,
      message: event.message ?? undefined,
      robot_name: task.robotName ?? undefined,
      pick_station: task.pickStationId,
      drop_station: task.dropStationId,
      created_at: event.timestamp
    });

  }
};

/* ---------------------------------------------------------
   Fetch inventory (paginated)
--------------------------------------------------------- */

export const fetchProductionInventory = async (
  page: number,
  limit: number
) => {

  const offset = (page - 1) * limit;

  const [dataRes, countRes] = await Promise.all([
    wmsDbPool.query(
      `
      SELECT
        id,
        task_id,
        fms_task_id,
        pick_station,
        drop_station,
        robot_name AS "robotName",
        robot_id AS "robotId",
        status,
        message,
        created_at,
        updated_at
      FROM wms_production_tasks
      ORDER BY created_at DESC
      LIMIT $1 OFFSET $2;
      `,
      [limit, offset]
    ),

    wmsDbPool.query(
      `SELECT COUNT(*)::int AS total FROM wms_production_tasks;`
    )
  ]);

  return {
    rows: dataRes.rows,
    total: countRes.rows[0]?.total ?? 0
  };
};

/* ---------------------------------------------------------
   Monitoring dashboard summary
--------------------------------------------------------- */

export const fetchProductionMonitoring = async () => {

  const [statusRes, recentRes] = await Promise.all([
    wmsDbPool.query(
      `
      SELECT status, COUNT(*)::int AS count
      FROM wms_production_tasks
      GROUP BY status
      ORDER BY status;
      `
    ),

    wmsDbPool.query(
      `
      SELECT
        task_id,
        status,
        pick_station,
        drop_station,
        created_at
      FROM wms_production_tasks
      ORDER BY created_at DESC
      LIMIT 20;
      `
    )
  ]);

  return {
    lifecycle: "production",
    statusSummary: statusRes.rows,
    recentTasks: recentRes.rows
  };
};

/* ---------------------------------------------------------
   Link WMS task id to FMS task id
--------------------------------------------------------- */

export const linkFmsTaskId = async (
  wms_task_id: string,
  fms_task_id: string | null,
  status: string
) => {

  const result = await wmsDbPool.query(
    `
    UPDATE wms_production_tasks
    SET
      fms_task_id = $2,
      status      = $3,
      updated_at  = NOW()
    WHERE task_id = $1
    RETURNING *;
    `,
    [wms_task_id, fms_task_id, status]
  );

  return result.rows[0];
};

/* ---------------------------------------------------------
   Update status using FMS task id
--------------------------------------------------------- */

export const updateProductionTaskStatusByFmsId = async (
  fms_task_id: string,
  status: string,
  robotId: string | null,
  robotName: string | null = null
) => {

  const result = await wmsDbPool.query(
    `
    UPDATE wms_production_tasks
    SET
      status     = CASE
          WHEN status IN (${TERMINAL_STATUS_SQL}) THEN status
          ELSE $2
        END,
      robot_id   = COALESCE(NULLIF($3,''), robot_id),
      robot_name = COALESCE(NULLIF($4,''), robot_name),
      updated_at = NOW()
    WHERE fms_task_id = $1
    RETURNING *;
    `,
    [fms_task_id, status, robotId ?? null, robotName ?? null]
  );

  return result.rows[0];
};


/* =========================================================================
   transport_tasks — upsert one task row
========================================================================= */
 
export const upsertTransportTask = async (
  task: TransportTaskUpsertInput
) => {
  const result = await wmsDbPool.query(
    `
    INSERT INTO transport_tasks
      (
        task_id, status, progress, robot_id,
        pick_station_id, drop_station_id, priority,
        current_phase, retry_count, error_message,
        graph_id, fms_created_at, fms_started_at, fms_completed_at,
        synced_at, updated_at
      )
    VALUES
      ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14, NOW(), NOW())
    ON CONFLICT (task_id) DO UPDATE SET
      status           = EXCLUDED.status,
      progress         = EXCLUDED.progress,
      robot_id         = COALESCE(EXCLUDED.robot_id,        transport_tasks.robot_id),
      pick_station_id  = COALESCE(EXCLUDED.pick_station_id, transport_tasks.pick_station_id),
      drop_station_id  = COALESCE(EXCLUDED.drop_station_id, transport_tasks.drop_station_id),
      priority         = EXCLUDED.priority,
      current_phase    = EXCLUDED.current_phase,
      retry_count      = EXCLUDED.retry_count,
      error_message    = EXCLUDED.error_message,
      graph_id         = COALESCE(EXCLUDED.graph_id,        transport_tasks.graph_id),
      fms_created_at   = COALESCE(EXCLUDED.fms_created_at,  transport_tasks.fms_created_at),
      fms_started_at   = COALESCE(EXCLUDED.fms_started_at,  transport_tasks.fms_started_at),
      fms_completed_at = EXCLUDED.fms_completed_at,
      synced_at        = NOW(),
      updated_at       = NOW()
    RETURNING *;
    `,
    [
      task.task_id,
      task.status,
      task.progress ?? 0,
      task.robot_id ?? null,
      task.pick_station_id ?? null,
      task.drop_station_id ?? null,
      task.priority ?? 5,
      task.current_phase ?? null,
      task.retry_count ?? 0,
      task.error_message ?? null,
      task.graph_id ?? null,
      task.fms_created_at ?? null,
      task.fms_started_at ?? null,
      task.fms_completed_at ?? null,
    ]
  );
  return result.rows[0];
};
 
/* =========================================================================
   transport_tasks — paginated list with optional filters
========================================================================= */
 
export const fetchTransportTasks = async (opts: {
  page: number;
  limit: number;
  status?: string;
  robot_id?: string;
}): Promise<{ rows: any[]; total: number }> => {
  const { page, limit, status, robot_id } = opts;
  const offset = (page - 1) * limit;
 
  const conditions: string[] = [];
  const params: unknown[] = [];
  let idx = 1;
 
  if (status) { conditions.push(`status = $${idx++}`); params.push(status); }
  if (robot_id) { conditions.push(`robot_id = $${idx++}`); params.push(robot_id); }
 
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
 
  const [dataRes, countRes] = await Promise.all([
    wmsDbPool.query(
      `SELECT * FROM transport_tasks ${where} ORDER BY synced_at DESC LIMIT $${idx++} OFFSET $${idx++};`,
      [...params, limit, offset]
    ),
    wmsDbPool.query(
      `SELECT COUNT(*)::int AS total FROM transport_tasks ${where};`,
      params
    ),
  ]);
 
  return { rows: dataRes.rows, total: countRes.rows[0]?.total ?? 0 };
};
 
/* =========================================================================
   transport_tasks — single task by task_id
========================================================================= */
 
export const fetchTransportTaskById = async (task_id: string) => {
  const result = await wmsDbPool.query(
    `SELECT * FROM transport_tasks WHERE task_id = $1;`,
    [task_id]
  );
  return result.rows[0] ?? null;
};
 
/* =========================================================================
   transport_task_events — insert one event (deduplicated)
========================================================================= */
 
export const insertTransportTaskEvent = async (
  event: TransportTaskEventInput
): Promise<void> => {
  await wmsDbPool.query(
    `
    INSERT INTO transport_task_events
      (task_id, event_type, phase_key, from_status, to_status,
       message, triggered_by, occurred_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
    ON CONFLICT (task_id, event_type, occurred_at) DO NOTHING;
    `,
    [
      event.task_id,
      event.event_type,
      event.phase_key ?? null,
      event.from_status ?? null,
      event.to_status ?? null,
      event.message ?? null,
      event.triggered_by ?? null,
      event.occurred_at,
    ]
  );
};
 
/* =========================================================================
   transport_task_events — all events for one task
========================================================================= */
 
export const fetchTransportTaskEvents = async (task_id: string) => {
  const result = await wmsDbPool.query(
    `SELECT * FROM transport_task_events WHERE task_id = $1 ORDER BY occurred_at ASC;`,
    [task_id]
  );
  return result.rows;
};
 
/* =========================================================================
   transport_snapshots — insert one row per sync run
========================================================================= */
 
export const insertTransportSnapshot = async (
  snap: TransportSnapshotInput
): Promise<void> => {
  await wmsDbPool.query(
    `
    INSERT INTO transport_snapshots
      (
        total_tasks, active_count, completed_last_24h, failed_last_24h,
        throughput_per_hour, status_breakdown, phase_metrics,
        recent_failures, fms_generated_at
      )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9);
    `,
    [
      snap.total_tasks,
      snap.active_count,
      snap.completed_last_24h,
      snap.failed_last_24h,
      snap.throughput_per_hour,
      JSON.stringify(snap.status_breakdown),
      JSON.stringify(snap.phase_metrics),
      JSON.stringify(snap.recent_failures),
      snap.fms_generated_at ?? null,
    ]
  );
};
 
/* =========================================================================
   transport_snapshots — recent rows for trend charts
========================================================================= */
 
export const fetchTransportSnapshots = async (limit = 48) => {
  const result = await wmsDbPool.query(
    `SELECT * FROM transport_snapshots ORDER BY captured_at DESC LIMIT $1;`,
    [limit]
  );
  return result.rows;
};
 
export const fetchLatestTransportSnapshot = async () => {
  const result = await wmsDbPool.query(
    `SELECT * FROM transport_snapshots ORDER BY captured_at DESC LIMIT 1;`
  );
  return result.rows[0] ?? null;
};
 
/* =========================================================================
   transport_robot_stats — upsert one robot
========================================================================= */
 
export const upsertTransportRobotStats = async (
  stats: TransportRobotStatsInput
): Promise<void> => {
  await wmsDbPool.query(
    `
    INSERT INTO transport_robot_stats
      (
        robot_id, active_tasks, completed_tasks, failed_tasks,
        success_rate, last_task_id, last_task_status, last_seen_at,
        synced_at, updated_at
      )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8, NOW(), NOW())
    ON CONFLICT (robot_id) DO UPDATE SET
      active_tasks     = EXCLUDED.active_tasks,
      completed_tasks  = EXCLUDED.completed_tasks,
      failed_tasks     = EXCLUDED.failed_tasks,
      success_rate     = EXCLUDED.success_rate,
      last_task_id     = COALESCE(EXCLUDED.last_task_id,     transport_robot_stats.last_task_id),
      last_task_status = COALESCE(EXCLUDED.last_task_status, transport_robot_stats.last_task_status),
      last_seen_at     = EXCLUDED.last_seen_at,
      synced_at        = NOW(),
      updated_at       = NOW();
    `,
    [
      stats.robot_id,
      stats.active_tasks,
      stats.completed_tasks,
      stats.failed_tasks,
      stats.success_rate,
      stats.last_task_id ?? null,
      stats.last_task_status ?? null,
      stats.last_seen_at ?? null,
    ]
  );
};
 
/* =========================================================================
   transport_robot_stats — reads
========================================================================= */
 
export const fetchAllTransportRobotStats = async () => {
  const result = await wmsDbPool.query(
    `SELECT * FROM transport_robot_stats ORDER BY updated_at DESC;`
  );
  return result.rows;
};
 
export const fetchTransportRobotStatsById = async (robot_id: string) => {
  const result = await wmsDbPool.query(
    `SELECT * FROM transport_robot_stats WHERE robot_id = $1;`,
    [robot_id]
  );
  return result.rows[0] ?? null;
};
 
/* =========================================================================
   transport monitoring dashboard summary — all from local DB
========================================================================= */
 
export const fetchTransportMonitoringSummary = async () => {
  const [statusRes, phaseRes, robotRes, recentFailRes, snapshotRes] =
    await Promise.all([
 
      wmsDbPool.query(
        `SELECT status, COUNT(*)::int AS count
         FROM transport_tasks
         GROUP BY status ORDER BY status;`
      ),
 
      wmsDbPool.query(
        `SELECT current_phase, COUNT(*)::int AS count
         FROM transport_tasks
         WHERE status = 'FAILED' AND current_phase IS NOT NULL
         GROUP BY current_phase ORDER BY count DESC;`
      ),
 
      wmsDbPool.query(
        `SELECT robot_id, active_tasks, completed_tasks, failed_tasks,
                success_rate, last_seen_at
         FROM transport_robot_stats
         ORDER BY updated_at DESC;`
      ),
 
      wmsDbPool.query(
        `SELECT task_id, status, current_phase, error_message,
                pick_station_id, drop_station_id, robot_id,
                fms_started_at, fms_completed_at, updated_at
         FROM transport_tasks
         WHERE status = 'FAILED'
         ORDER BY updated_at DESC
         LIMIT 20;`
      ),
 
      wmsDbPool.query(
        `SELECT * FROM transport_snapshots ORDER BY captured_at DESC LIMIT 1;`
      ),
    ]);
 
  return {
    statusSummary:  statusRes.rows,
    phaseFailures:  phaseRes.rows,
    robots:         robotRes.rows,
    recentFailures: recentFailRes.rows,
    latestSnapshot: snapshotRes.rows[0] ?? null,
  };
};
 
/* =========================================================================
   transport statistics — mirrors FMS /statistics shape
========================================================================= */
 
export const fetchTransportStatistics = async () => {
  const [statusRes, totalRes, activeRes] = await Promise.all([
    wmsDbPool.query(
      `SELECT status, COUNT(*)::int AS count FROM transport_tasks GROUP BY status ORDER BY status;`
    ),
    wmsDbPool.query(`SELECT COUNT(*)::int AS total FROM transport_tasks;`),
    wmsDbPool.query(
      `SELECT COUNT(*)::int AS count FROM transport_tasks
       WHERE status NOT IN ('FAILED','COMPLETED','CANCELLED');`
    ),
  ]);
 
  return {
    total:       totalRes.rows[0]?.total  ?? 0,
    activeCount: activeRes.rows[0]?.count ?? 0,
    byStatus:    statusRes.rows,
  };
};
 
