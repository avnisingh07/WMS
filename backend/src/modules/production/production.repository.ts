import { wmsDbPool } from "../../shared/infrastructure/db";

interface FMSResponseInput {
  task_id: string;
  station: string;
  robotName: string;
  status: string;
  message?: string;
}

const parseStationPair = (station: string) => {
  const [pick, drop] = station.split("->").map((s) => s.trim());
  if (pick && drop) {
    return { pickStation: pick, dropStation: drop };
  }
  const fallback = station?.trim() || "UNKNOWN";
  return { pickStation: fallback, dropStation: fallback };
};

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
      VALUES ($1, $2, $3, 'UNKNOWN', 'CREATED', $4)
      RETURNING *;
    `,
    [
      payload.task_id,
      payload.pickStationId,
      payload.dropStationId,
      `Action=${payload.action}; Priority=${payload.priority}`,
    ]
  );

  return result.rows[0];
};

export const updateProductionTaskStatus = async (task_id: string, status: string) => {
  const result = await wmsDbPool.query(
    `
      UPDATE wms_production_tasks
      SET status = $2
      WHERE task_id = $1
      RETURNING *;
    `,
    [task_id, status]
  );

  return result.rows[0];
};

export const saveProductionResponse = async (payload: FMSResponseInput) => {
  const { pickStation, dropStation } = parseStationPair(payload.station);

  const result = await wmsDbPool.query(
    `
      INSERT INTO wms_production_tasks
        (task_id, pick_station, drop_station, robot_name, status, message)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *;
    `,
    [
      payload.task_id,
      pickStation,
      dropStation,
      payload.robotName,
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
          pick_station,
          drop_station,
          robot_name AS "robotName",
          status,
          message,
          created_at
        FROM wms_production_tasks
        ORDER BY created_at DESC
        LIMIT $1 OFFSET $2;
      `,
      [limit, offset]
    ),
    wmsDbPool.query(`SELECT COUNT(*)::int AS total FROM wms_production_tasks;`),
  ]);

  return { rows: dataRes.rows, total: countRes.rows[0]?.total ?? 0 };
};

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
        SELECT task_id, status, pick_station, drop_station, created_at
        FROM wms_production_tasks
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
