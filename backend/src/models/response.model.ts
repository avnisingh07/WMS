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
      CREATE TABLE IF NOT EXISTS wms_test_robot_backend_logs (
        id BIGSERIAL PRIMARY KEY,
        order_id VARCHAR(255) NOT NULL,
        robot_id VARCHAR(100),
        robot_name VARCHAR(255),
        target_station VARCHAR(255),
        final_status VARCHAR(100),
        normalized_status VARCHAR(100),
        duration_seconds NUMERIC(10, 2),
        total_waypoints INTEGER,
        interpolated_points INTEGER,
        path_distance_m NUMERIC(10, 3),
        final_distance_to_goal_m NUMERIC(10, 3),
        final_speed_mps NUMERIC(10, 3),
        mission_complete BOOLEAN,
        goal_uuid JSONB,
        action_result JSONB,
        last_feedback JSONB,
        timeline JSONB,
        raw_log_text TEXT,
        raw_payload JSONB NOT NULL,
        source_timestamp TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await wmsDbPool.query(`
      CREATE TABLE IF NOT EXISTS wms_test_fms_backend_logs (
        id BIGSERIAL PRIMARY KEY,
        order_id VARCHAR(255) NOT NULL,
        robot_id VARCHAR(100),
        robot_name VARCHAR(255),
        station_id VARCHAR(255),
        station_name VARCHAR(255),
        station_type VARCHAR(100),
        station_position JSONB,
        graph_id VARCHAR(255),
        graph_name VARCHAR(255),
        graph_version VARCHAR(100),
        node_count INTEGER,
        path_count INTEGER,
        bezier_path_count INTEGER,
        waypoint_count INTEGER,
        total_distance_m NUMERIC(10, 3),
        estimated_travel_time_s NUMERIC(10, 2),
        mqtt_topic VARCHAR(255),
        payload_size_bytes INTEGER,
        payload_size_formatted VARCHAR(100),
        payload_efficiency VARCHAR(50),
        raw_log_text TEXT,
        raw_payload JSONB NOT NULL,
        source_timestamp TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await wmsDbPool.query(`
      CREATE TABLE IF NOT EXISTS wms_production_robot_backend_logs (
        id BIGSERIAL PRIMARY KEY,
        order_id VARCHAR(255) NOT NULL,
        robot_id VARCHAR(100),
        robot_name VARCHAR(255),
        target_station VARCHAR(255),
        final_status VARCHAR(100),
        normalized_status VARCHAR(100),
        duration_seconds NUMERIC(10, 2),
        total_waypoints INTEGER,
        interpolated_points INTEGER,
        path_distance_m NUMERIC(10, 3),
        final_distance_to_goal_m NUMERIC(10, 3),
        final_speed_mps NUMERIC(10, 3),
        mission_complete BOOLEAN,
        goal_uuid JSONB,
        action_result JSONB,
        last_feedback JSONB,
        timeline JSONB,
        raw_log_text TEXT,
        raw_payload JSONB NOT NULL,
        source_timestamp TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await wmsDbPool.query(`
      CREATE TABLE IF NOT EXISTS wms_production_fms_backend_logs (
        id BIGSERIAL PRIMARY KEY,
        order_id VARCHAR(255) NOT NULL,
        robot_id VARCHAR(100),
        robot_name VARCHAR(255),
        station_id VARCHAR(255),
        station_name VARCHAR(255),
        station_type VARCHAR(100),
        station_position JSONB,
        graph_id VARCHAR(255),
        graph_name VARCHAR(255),
        graph_version VARCHAR(100),
        node_count INTEGER,
        path_count INTEGER,
        bezier_path_count INTEGER,
        waypoint_count INTEGER,
        total_distance_m NUMERIC(10, 3),
        estimated_travel_time_s NUMERIC(10, 2),
        mqtt_topic VARCHAR(255),
        payload_size_bytes INTEGER,
        payload_size_formatted VARCHAR(100),
        payload_efficiency VARCHAR(50),
        raw_log_text TEXT,
        raw_payload JSONB NOT NULL,
        source_timestamp TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await wmsDbPool.query(`CREATE INDEX IF NOT EXISTS idx_wms_tasks_task_id ON wms_tasks(task_id);`);
    await wmsDbPool.query(
      `CREATE INDEX IF NOT EXISTS idx_wms_production_tasks_task_id ON wms_production_tasks(task_id);`
    );
    await wmsDbPool.query(
      `CREATE INDEX IF NOT EXISTS idx_wms_action_logs_task_id ON wms_action_logs(task_id);`
    );
    await wmsDbPool.query(
      `CREATE INDEX IF NOT EXISTS idx_wms_test_robot_backend_logs_order_id ON wms_test_robot_backend_logs(order_id);`
    );
    await wmsDbPool.query(
      `CREATE INDEX IF NOT EXISTS idx_wms_test_robot_backend_logs_created_at ON wms_test_robot_backend_logs(created_at DESC);`
    );
    await wmsDbPool.query(
      `CREATE INDEX IF NOT EXISTS idx_wms_test_fms_backend_logs_order_id ON wms_test_fms_backend_logs(order_id);`
    );
    await wmsDbPool.query(
      `CREATE INDEX IF NOT EXISTS idx_wms_test_fms_backend_logs_created_at ON wms_test_fms_backend_logs(created_at DESC);`
    );
    await wmsDbPool.query(
      `CREATE INDEX IF NOT EXISTS idx_wms_production_robot_backend_logs_order_id ON wms_production_robot_backend_logs(order_id);`
    );
    await wmsDbPool.query(
      `CREATE INDEX IF NOT EXISTS idx_wms_production_robot_backend_logs_created_at ON wms_production_robot_backend_logs(created_at DESC);`
    );
    await wmsDbPool.query(
      `CREATE INDEX IF NOT EXISTS idx_wms_production_fms_backend_logs_order_id ON wms_production_fms_backend_logs(order_id);`
    );
    await wmsDbPool.query(
      `CREATE INDEX IF NOT EXISTS idx_wms_production_fms_backend_logs_created_at ON wms_production_fms_backend_logs(created_at DESC);`
    );
  } catch (err: any) {
    console.error("Error initializing WMS tables:", err.message);
    throw err;
  }
};
