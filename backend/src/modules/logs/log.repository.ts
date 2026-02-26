import { wmsDbPool } from "../../shared/infrastructure/db";

interface CreateLogInput {
  task_id: string;
  action: string;
  station_name: string;
  status: string;
  source?: string;
  message?: string;
}

export async function createActionLog(payload: CreateLogInput) {
  const result = await wmsDbPool.query(
    `
    INSERT INTO wms_action_logs
      (task_id, action, station_name, status, source, message)
    VALUES
      ($1, $2, $3, $4, $5, $6)
    RETURNING *;
    `,
    [
      payload.task_id,
      payload.action,
      payload.station_name,
      payload.status,
      payload.source ?? "UNKNOWN",
      payload.message ?? null,
    ]
  );

  return result.rows[0];
}
