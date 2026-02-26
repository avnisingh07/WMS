import { wmsDbPool } from "../shared/infrastructure/db";

export const initWMSTable = async () => {
  try {
    await wmsDbPool.query(`
      CREATE TABLE IF NOT EXISTS wms_tasks (
        id SERIAL PRIMARY KEY,
        task_id VARCHAR(255) NOT NULL,
        mode VARCHAR(20) NOT NULL DEFAULT 'test',
        action VARCHAR(100),
        station_name VARCHAR(255),
        station_id VARCHAR(255),
        station VARCHAR(255),
        target_station VARCHAR(255),
        pick_station VARCHAR(255),
        drop_station VARCHAR(255),
        priority INTEGER NOT NULL DEFAULT 1,
        robot_name VARCHAR(255) NOT NULL DEFAULT 'UNKNOWN',
        robot_id VARCHAR(255) NOT NULL DEFAULT 'UNKNOWN',
        status VARCHAR(100) NOT NULL,
        message TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await wmsDbPool.query(`ALTER TABLE wms_tasks ADD COLUMN IF NOT EXISTS mode VARCHAR(20) NOT NULL DEFAULT 'test';`);
    await wmsDbPool.query(`ALTER TABLE wms_tasks ADD COLUMN IF NOT EXISTS action VARCHAR(100);`);
    await wmsDbPool.query(`ALTER TABLE wms_tasks ADD COLUMN IF NOT EXISTS station_name VARCHAR(255);`);
    await wmsDbPool.query(`ALTER TABLE wms_tasks ADD COLUMN IF NOT EXISTS station_id VARCHAR(255);`);
    await wmsDbPool.query(`ALTER TABLE wms_tasks ADD COLUMN IF NOT EXISTS station VARCHAR(255);`);
    await wmsDbPool.query(`ALTER TABLE wms_tasks ADD COLUMN IF NOT EXISTS target_station VARCHAR(255);`);
    await wmsDbPool.query(`ALTER TABLE wms_tasks ADD COLUMN IF NOT EXISTS pick_station VARCHAR(255);`);
    await wmsDbPool.query(`ALTER TABLE wms_tasks ADD COLUMN IF NOT EXISTS drop_station VARCHAR(255);`);
    await wmsDbPool.query(`ALTER TABLE wms_tasks ADD COLUMN IF NOT EXISTS priority INTEGER NOT NULL DEFAULT 1;`);
    await wmsDbPool.query(`ALTER TABLE wms_tasks ADD COLUMN IF NOT EXISTS robot_name VARCHAR(255) NOT NULL DEFAULT 'UNKNOWN';`);
    await wmsDbPool.query(`ALTER TABLE wms_tasks ADD COLUMN IF NOT EXISTS robot_id VARCHAR(255) NOT NULL DEFAULT 'UNKNOWN';`);
    await wmsDbPool.query(`ALTER TABLE wms_tasks ALTER COLUMN robot_name SET DEFAULT 'UNKNOWN';`);
    await wmsDbPool.query(`ALTER TABLE wms_tasks ALTER COLUMN robot_id SET DEFAULT 'UNKNOWN';`);
    await wmsDbPool.query(`ALTER TABLE wms_tasks ALTER COLUMN station DROP NOT NULL;`);

    await wmsDbPool.query(`
      ALTER TABLE wms_tasks
      DROP CONSTRAINT IF EXISTS chk_wms_tasks_mode;
    `);
    await wmsDbPool.query(`
      ALTER TABLE wms_tasks
      ADD CONSTRAINT chk_wms_tasks_mode CHECK (mode IN ('test', 'production'));
    `);

    await wmsDbPool.query(`CREATE INDEX IF NOT EXISTS idx_wms_tasks_mode ON wms_tasks(mode);`);
    await wmsDbPool.query(`CREATE INDEX IF NOT EXISTS idx_wms_tasks_task_id ON wms_tasks(task_id);`);

    const legacyTable = await wmsDbPool.query(
      `SELECT to_regclass('public.wms_production_tasks') AS table_name;`
    );

    if (legacyTable.rows[0]?.table_name) {
      await wmsDbPool.query(`
        INSERT INTO wms_tasks (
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
          status,
          message,
          created_at,
          updated_at
        )
        SELECT
          p.task_id,
          'production',
          'PICK_DROP',
          p.pick_station || ' -> ' || p.drop_station,
          p.pick_station || ' -> ' || p.drop_station,
          p.pick_station,
          p.drop_station,
          COALESCE(p.priority, 1),
          COALESCE(p.robot_name, 'UNKNOWN'),
          COALESCE(p.robot_id, 'UNKNOWN'),
          p.status,
          p.message,
          p.created_at,
          p.updated_at
        FROM wms_production_tasks p
        WHERE NOT EXISTS (
          SELECT 1
          FROM wms_tasks t
          WHERE t.mode = 'production'
            AND t.task_id = p.task_id
            AND t.created_at = p.created_at
            AND COALESCE(t.pick_station, '') = COALESCE(p.pick_station, '')
            AND COALESCE(t.drop_station, '') = COALESCE(p.drop_station, '')
        );
      `);
    }
  } catch (err: any) {
    console.error("Error initializing WMS table:", err.message);
    throw err;
  }
};
