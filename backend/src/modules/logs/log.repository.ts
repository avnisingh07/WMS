import { wmsDbPool } from "../../shared/infrastructure/db";

interface CreateLogInput {
  task_id: string;
  action: string;
  status: string;
  source?: string;
  message?: string;

  robot_name?: string | null;
  pick_station?: string | null;
  drop_station?: string | null;
  fms_task_id?: string | null;
}

/**
 * Insert lifecycle event into wms_action_logs
 */
export async function createActionLog(payload: CreateLogInput) {
  const result = await wmsDbPool.query(
    `
    INSERT INTO wms_action_logs
      (
        task_id,
        action,
        status,
        source,
        message,
        robot_name,
        pick_station,
        drop_station,
        fms_task_id
      )
    VALUES
      ($1,$2,$3,$4,$5,$6,$7,$8,$9)
    RETURNING *;
    `,
    [
      payload.task_id,
      payload.action,
      payload.status,
      payload.source ?? "SYSTEM",
      payload.message ?? null,
      payload.robot_name ?? null,
      payload.pick_station ?? null,
      payload.drop_station ?? null,
      payload.fms_task_id ?? null
    ]
  );

  return result.rows[0];
}