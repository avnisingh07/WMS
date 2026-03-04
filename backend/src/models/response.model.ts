import { wmsDbPool } from "../shared/infrastructure/db";

export const initWMSTable = async () => {
  try {
    await wmsDbPool.query(`
      CREATE TABLE IF NOT EXISTS wms_tasks (
        id SERIAL PRIMARY KEY,
        task_id VARCHAR(255) NOT NULL,
        station VARCHAR(255) NOT NULL,
        robot_name VARCHAR(255) NOT NULL DEFAULT 'UNKNOWN',
        status VARCHAR(100) NOT NULL,
        message TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await wmsDbPool.query(`
      CREATE TABLE IF NOT EXISTS wms_production_tasks (
        id SERIAL PRIMARY KEY,
        task_id VARCHAR(255) NOT NULL,
        pick_station VARCHAR(255) NOT NULL,
        drop_station VARCHAR(255) NOT NULL,
        robot_name VARCHAR(255) NOT NULL DEFAULT 'UNKNOWN',
        status VARCHAR(100) NOT NULL,
        message TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await wmsDbPool.query(`
      CREATE TABLE IF NOT EXISTS wms_action_logs (
        id SERIAL PRIMARY KEY,
        task_id VARCHAR(255) NOT NULL,
        action VARCHAR(100) NOT NULL,
        station_name VARCHAR(255) NOT NULL,
        status VARCHAR(100) NOT NULL,
        source VARCHAR(50) NOT NULL DEFAULT 'UNKNOWN',
        message TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await wmsDbPool.query(`CREATE INDEX IF NOT EXISTS idx_wms_tasks_task_id ON wms_tasks(task_id);`);
    await wmsDbPool.query(
      `CREATE INDEX IF NOT EXISTS idx_wms_production_tasks_task_id ON wms_production_tasks(task_id);`
    );
    await wmsDbPool.query(
      `CREATE INDEX IF NOT EXISTS idx_wms_action_logs_task_id ON wms_action_logs(task_id);`
    );
  } catch (err: any) {
    console.error("Error initializing WMS tables:", err.message);
    throw err;
  }
};
