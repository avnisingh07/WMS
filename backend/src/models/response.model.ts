import { wmsDbPool } from "../shared/infrastructure/db";

export const initWMSTable = async () => {
  try {

    /* ------------------------------
       Production task snapshot table
    ------------------------------ */

    await wmsDbPool.query(`
      CREATE TABLE IF NOT EXISTS wms_production_tasks (
        id SERIAL PRIMARY KEY,
        task_id VARCHAR(255) NOT NULL,
        pick_station VARCHAR(255) NOT NULL,
        drop_station VARCHAR(255) NOT NULL,
        robot_name VARCHAR(255) NOT NULL DEFAULT 'UNKNOWN',
        robot_id VARCHAR(255),
        status VARCHAR(100) NOT NULL,
        message TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    /* ------------------------------
       Ensure new columns exist
    ------------------------------ */

    await wmsDbPool.query(`
      ALTER TABLE wms_production_tasks
      ADD COLUMN IF NOT EXISTS fms_task_id VARCHAR(255);
    `);

    await wmsDbPool.query(`
      ALTER TABLE wms_production_tasks
      ADD COLUMN IF NOT EXISTS robot_id VARCHAR(255);
    `);

    await wmsDbPool.query(`
      ALTER TABLE wms_production_tasks
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
    `);


    /* ------------------------------
       Lifecycle log table
    ------------------------------ */

    await wmsDbPool.query(`
      CREATE TABLE IF NOT EXISTS wms_action_logs (
        id SERIAL PRIMARY KEY,
        task_id VARCHAR(255) NOT NULL,
        action VARCHAR(100) NOT NULL,
        status VARCHAR(100) NOT NULL,
        source VARCHAR(50) NOT NULL DEFAULT 'UNKNOWN',
        message TEXT,
        robot_name VARCHAR(255),
        pick_station VARCHAR(255),
        drop_station VARCHAR(255),
        created_at TIMESTAMP NOT NULL
      );
    `);

    /* add fms_task_id to lifecycle table */

    await wmsDbPool.query(`
      ALTER TABLE wms_action_logs
      ADD COLUMN IF NOT EXISTS fms_task_id VARCHAR(255);
    `);


    /* ------------------------------
       Indexes
    ------------------------------ */

    await wmsDbPool.query(`
      CREATE INDEX IF NOT EXISTS idx_wms_production_tasks_task_id
      ON wms_production_tasks(task_id);
    `);

    await wmsDbPool.query(`
      CREATE INDEX IF NOT EXISTS idx_wms_production_tasks_fms_task_id
      ON wms_production_tasks(fms_task_id);
    `);

    await wmsDbPool.query(`
      CREATE INDEX IF NOT EXISTS idx_wms_action_logs_task_id
      ON wms_action_logs(task_id);
    `);

    await wmsDbPool.query(`
      CREATE INDEX IF NOT EXISTS idx_wms_action_logs_fms_task_id
      ON wms_action_logs(fms_task_id);
    `);


    /* ------------------------------
       Prevent duplicate lifecycle logs
    ------------------------------ */

    await wmsDbPool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'unique_task_event'
        ) THEN
          ALTER TABLE wms_action_logs
          ADD CONSTRAINT unique_task_event
          UNIQUE (task_id, action, created_at);
        END IF;
      END
      $$;
    `);

    console.log("WMS tables initialized successfully");

  } catch (err: any) {
    console.error("Error initializing WMS tables:", err.message);
    throw err;
  }
};
