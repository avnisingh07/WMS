import { wmsDbPool } from "../../shared/infrastructure/db";

interface FMSResponseInput {
  task_id: string;
  station: string;
  robotName: string;
  robotId: string;
  status: string;
  message?: string;
}

export const createProductionTaskRecord = async (payload: {
  task_id: string;
  action: string;
  pickStationId: string;
  dropStationId: string;
  priority: number;
}) => {
  const stationLabel = `${payload.pickStationId} -> ${payload.dropStationId}`;

  const result = await wmsDbPool.query(
    `
      INSERT INTO wms_tasks
        (
          task_id,
          mode,
          action,
          station_name,
          station,
          pick_station,
          drop_station,
          priority,
          robot_name,
          robot_id,
          status
        )
      VALUES ($1, 'production', $2, $3, $4, $5, $6, $7, 'UNKNOWN', 'UNKNOWN', 'CREATED')
      RETURNING *;
    `,
    [
      payload.task_id,
      payload.action,
      stationLabel,
      stationLabel,
      payload.pickStationId,
      payload.dropStationId,
      payload.priority,
    ]
  );

  return result.rows[0];
};

export const updateProductionTaskStatus = async (task_id: string, status: string) => {
  const result = await wmsDbPool.query(
    `
      UPDATE wms_tasks
      SET status = $2, updated_at = NOW()
      WHERE task_id = $1 AND mode = 'production'
      RETURNING *;
    `,
    [task_id, status]
  );

  return result.rows[0];
};

export const saveProductionResponse = async (payload: FMSResponseInput) => {
  const result = await wmsDbPool.query(
    `
      INSERT INTO wms_tasks
        (task_id, mode, station, robot_name, robot_id, status, message)
      VALUES ($1, 'production', $2, $3, $4, $5, $6)
      RETURNING *;
    `,
    [
      payload.task_id,
      payload.station,
      payload.robotName,
      payload.robotId,
      payload.status,
      payload.message ?? null,
    ]
  );

  return result.rows[0];
};

export const fetchProductionInventory = async (page: number, limit: number) => {
  const offset = (page - 1) * limit;

  const [dataRes, countRes] = await Promise.all([
    wmsDbPool.query(
      `
        SELECT
          id,
          task_id,
          COALESCE(station, pick_station || ' -> ' || drop_station) AS station,
          pick_station,
          drop_station,
          robot_name AS "robotName",
          robot_id AS "robotId",
          status,
          message,
          created_at,
          updated_at
        FROM wms_tasks
        WHERE mode = 'production'
        ORDER BY created_at DESC
        LIMIT $1 OFFSET $2;
      `,
      [limit, offset]
    ),
    wmsDbPool.query(`SELECT COUNT(*)::int AS total FROM wms_tasks WHERE mode = 'production';`),
  ]);

  return { rows: dataRes.rows, total: countRes.rows[0]?.total ?? 0 };
};

export const fetchProductionMonitoring = async () => {
  const [statusRes, recentRes] = await Promise.all([
    wmsDbPool.query(
      `
        SELECT status, COUNT(*)::int AS count
        FROM wms_tasks
        WHERE mode = 'production'
        GROUP BY status
        ORDER BY status;
      `
    ),
    wmsDbPool.query(
      `
        SELECT task_id, status, pick_station, drop_station, created_at
        FROM wms_tasks
        WHERE mode = 'production'
        ORDER BY created_at DESC
        LIMIT 20;
      `
    ),
  ]);

  return {
    lifecycle: "production",
    statusSummary: statusRes.rows,
    recentTasks: recentRes.rows,
  };
};
