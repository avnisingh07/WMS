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

      // ─────────────────────────────────────────────────────────────────────────────
      // TABLE 1: transport_tasks
      // One row per FMS task. Upserted on every sync — always reflects latest state.
      // ─────────────────────────────────────────────────────────────────────────────
       
      await wmsDbPool.query(`
        CREATE TABLE IF NOT EXISTS transport_tasks (
          id                SERIAL PRIMARY KEY,
          task_id           VARCHAR(255)  NOT NULL UNIQUE,   -- FMS taskId e.g. TRANS-xxx
          status            VARCHAR(100)  NOT NULL,
          progress          INT           NOT NULL DEFAULT 0,
          robot_id          VARCHAR(255),
          pick_station_id   VARCHAR(100),
          drop_station_id   VARCHAR(100),
          priority          INT           NOT NULL DEFAULT 5,
          current_phase     VARCHAR(100),
          retry_count       INT           NOT NULL DEFAULT 0,
          error_message     TEXT,
          graph_id          VARCHAR(255),
          fms_created_at    TIMESTAMP,
          fms_started_at    TIMESTAMP,
          fms_completed_at  TIMESTAMP,
          synced_at         TIMESTAMP     NOT NULL DEFAULT NOW(),
          created_at        TIMESTAMP     NOT NULL DEFAULT NOW(),
          updated_at        TIMESTAMP     NOT NULL DEFAULT NOW()
        );
      `);
       
      await wmsDbPool.query(`
        CREATE INDEX IF NOT EXISTS idx_transport_tasks_status
          ON transport_tasks(status);
      `);
       
      await wmsDbPool.query(`
        CREATE INDEX IF NOT EXISTS idx_transport_tasks_robot_id
          ON transport_tasks(robot_id);
      `);
       
      await wmsDbPool.query(`
        CREATE INDEX IF NOT EXISTS idx_transport_tasks_synced_at
          ON transport_tasks(synced_at DESC);
      `);
       
      // ─────────────────────────────────────────────────────────────────────────────
      // TABLE 2: transport_task_events
      // Append-only. One row per FMS event/phase entry per task.
      // Deduplicated by (task_id, event_type, occurred_at).
      // ─────────────────────────────────────────────────────────────────────────────
       
      await wmsDbPool.query(`
        CREATE TABLE IF NOT EXISTS transport_task_events (
          id            SERIAL PRIMARY KEY,
          task_id       VARCHAR(255)  NOT NULL,   -- FK → transport_tasks.task_id
          event_type    VARCHAR(100)  NOT NULL,
          phase_key     VARCHAR(100),
          from_status   VARCHAR(100),
          to_status     VARCHAR(100),
          message       TEXT,
          triggered_by  VARCHAR(100),
          occurred_at   TIMESTAMP     NOT NULL,
          created_at    TIMESTAMP     NOT NULL DEFAULT NOW()
        );
      `);
       
      await wmsDbPool.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'uq_transport_task_event'
          ) THEN
            ALTER TABLE transport_task_events
              ADD CONSTRAINT uq_transport_task_event
              UNIQUE (task_id, event_type, occurred_at);
          END IF;
        END
        $$;
      `);
       
      await wmsDbPool.query(`
        CREATE INDEX IF NOT EXISTS idx_transport_task_events_task_id
          ON transport_task_events(task_id);
      `);
       
      // ─────────────────────────────────────────────────────────────────────────────
      // TABLE 3: transport_snapshots
      // One row per sync run from /dashboard/overview.
      // Used to plot trends over time (failure rate, throughput, active count).
      // ─────────────────────────────────────────────────────────────────────────────
       
      await wmsDbPool.query(`
        CREATE TABLE IF NOT EXISTS transport_snapshots (
          id                    SERIAL PRIMARY KEY,
          total_tasks           INT   NOT NULL DEFAULT 0,
          active_count          INT   NOT NULL DEFAULT 0,
          completed_last_24h    INT   NOT NULL DEFAULT 0,
          failed_last_24h       INT   NOT NULL DEFAULT 0,
          throughput_per_hour   NUMERIC(10,2) NOT NULL DEFAULT 0,
          status_breakdown      JSONB,           -- [{status, count}, ...]
          phase_metrics         JSONB,           -- [{phaseKey, avgDurationMs, errorRate, count}, ...]
          recent_failures       JSONB,           -- last N failure entries from overview
          fms_generated_at      TIMESTAMP,       -- generatedAt from FMS response
          captured_at           TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);
       
      await wmsDbPool.query(`
        CREATE INDEX IF NOT EXISTS idx_transport_snapshots_captured_at
          ON transport_snapshots(captured_at DESC);
      `);
       
      // ─────────────────────────────────────────────────────────────────────────────
      // TABLE 4: transport_robot_stats
      // One row per robot, upserted on each sync. Latest known stats per robot.
      // ─────────────────────────────────────────────────────────────────────────────
       
      await wmsDbPool.query(`
        CREATE TABLE IF NOT EXISTS transport_robot_stats (
          id               SERIAL PRIMARY KEY,
          robot_id         VARCHAR(255) NOT NULL UNIQUE,
          active_tasks     INT  NOT NULL DEFAULT 0,
          completed_tasks  INT  NOT NULL DEFAULT 0,
          failed_tasks     INT  NOT NULL DEFAULT 0,
          success_rate     NUMERIC(5,2) NOT NULL DEFAULT 0,
          last_task_id     VARCHAR(255),
          last_task_status VARCHAR(100),
          last_seen_at     TIMESTAMP,
          synced_at        TIMESTAMP NOT NULL DEFAULT NOW(),
          created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at       TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);
       
      await wmsDbPool.query(`
        CREATE INDEX IF NOT EXISTS idx_transport_robot_stats_robot_id
          ON transport_robot_stats(robot_id);
      `);


    console.log("WMS tables initialized successfully");

  } catch (err: any) {
    console.error("Error initializing WMS tables:", err.message);
    throw err;
  }
};
