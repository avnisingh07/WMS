import { wmsDbPool } from "../../shared/infrastructure/db";

interface FMSResponseInput {
  task_id: string;
  station: string;
  robotName: string;
  robotId: string;
  status: string;
  message?: string;
}

export const createTestTaskRecord = async (payload: {
  task_id: string;
  action: string;
  stationId: string;
  priority: number;
}) => {
  const result = await wmsDbPool.query(
    `
      INSERT INTO wms_tasks
        (task_id, mode, action, station_name, station_id, target_station, station, priority, robot_name, robot_id, status)
      VALUES ($1, 'test', $2, $3, $4, $5, $6, $7, 'UNKNOWN', 'UNKNOWN', 'CREATED')
      RETURNING *;
    `,
    [
      payload.task_id,
      payload.action,
      payload.stationId,
      payload.stationId,
      payload.stationId,
      payload.stationId,
      payload.priority,
    ]
  );

  return result.rows[0];
};

export const updateTestTaskStatus = async (task_id: string, status: string) => {
  const result = await wmsDbPool.query(
    `
      UPDATE wms_tasks
      SET status = $2, updated_at = NOW()
      WHERE task_id = $1 AND mode = 'test'
      RETURNING *;
    `,
    [task_id, status]
  );

  return result.rows[0];
};

export const saveTestResponse = async (payload: FMSResponseInput) => {
  const result = await wmsDbPool.query(
    `
      INSERT INTO wms_tasks
        (task_id, mode, station, target_station, robot_name, robot_id, status, message)
      VALUES ($1, 'test', $2, $3, $4, $5, $6, $7)
      RETURNING *;
    `,
    [
      payload.task_id,
      payload.station,
      payload.station,
      payload.robotName,
      payload.robotId,
      payload.status,
      payload.message ?? null,
    ]
  );

  return result.rows[0];
};

export const fetchTestInventory = async (page: number, limit: number) => {
  const offset = (page - 1) * limit;

  const [dataRes, countRes] = await Promise.all([
    wmsDbPool.query(
      `
        SELECT
          id,
          task_id,
          COALESCE(station, target_station) AS station,
          target_station,
          robot_name AS "robotName",
          robot_id AS "robotId",
          status,
          message,
          created_at,
          updated_at
        FROM wms_tasks
        WHERE mode = 'test'
        ORDER BY created_at DESC
        LIMIT $1 OFFSET $2;
      `,
      [limit, offset]
    ),
    wmsDbPool.query(`SELECT COUNT(*)::int AS total FROM wms_tasks WHERE mode = 'test';`),
  ]);

  return { rows: dataRes.rows, total: countRes.rows[0]?.total ?? 0 };
};

export const fetchTestMonitoring = async () => {
  const [statusRes, recentRes] = await Promise.all([
    wmsDbPool.query(
      `
        SELECT status, COUNT(*)::int AS count
        FROM wms_tasks
        WHERE mode = 'test'
        GROUP BY status
        ORDER BY status;
      `
    ),
    wmsDbPool.query(
      `
        SELECT task_id, status, station, created_at
        FROM wms_tasks
        WHERE mode = 'test'
        ORDER BY created_at DESC
        LIMIT 20;
      `
    ),
  ]);

  return {
    lifecycle: "test",
    statusSummary: statusRes.rows,
    recentTasks: recentRes.rows,
  };
};
