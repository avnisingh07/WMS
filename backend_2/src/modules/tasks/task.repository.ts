import { wmsDbPool } from "../../config/db";

export async function createWmsTask(payload: {
  task_id: string;
  action: string;
  station_name: string;
  station_id?: string;
  priority?: number;
}) {
  const result = await wmsDbPool.query(
    `
    INSERT INTO wms_tasks
      (task_id, action, station_name, station_id, priority, status)
    VALUES
      ($1, $2, $3, $4, $5, 'CREATED')
    RETURNING *;
    `,
    [
      payload.task_id,
      payload.action,
      payload.station_name,
      payload.station_id ?? null,
      payload.priority ?? 0,
    ]
  );

  return result.rows[0];
}

export async function markTaskAccepted(task_id: string) {
  const result = await wmsDbPool.query(
    `
    UPDATE wms_tasks
    SET status = 'ACCEPTED', updated_at = NOW()
    WHERE task_id = $1
    RETURNING *;
    `,
    [task_id]
  );

  return result.rows[0];
}

export async function updateTaskStatus(
  task_id: string,
  status: string
) {
  const result = await wmsDbPool.query(
    `
    UPDATE wms_tasks
    SET status = $2, updated_at = NOW()
    WHERE task_id = $1
    RETURNING *;
    `,
    [task_id, status]
  );

  return result.rows[0];
}
