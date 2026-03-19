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
    SET status = $2,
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
      status     = $3,
      message    = $4,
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
      status     = $2,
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
