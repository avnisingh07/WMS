import { wmsDbPool } from "../../shared/infrastructure/db";
import {
  NormalizedFmsBackendLog,
  NormalizedRobotBackendLog,
} from "../logs/backend-log-normalizer";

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

export const saveProductionRobotBackendLog = async (
  payload: NormalizedRobotBackendLog
) => {
  const result = await wmsDbPool.query(
    `
      INSERT INTO wms_production_robot_backend_logs
      (
        order_id,
        robot_id,
        robot_name,
        target_station,
        final_status,
        normalized_status,
        duration_seconds,
        total_waypoints,
        interpolated_points,
        path_distance_m,
        final_distance_to_goal_m,
        final_speed_mps,
        mission_complete,
        goal_uuid,
        action_result,
        last_feedback,
        timeline,
        raw_log_text,
        raw_payload,
        source_timestamp
      )
      VALUES
      (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17, $18, $19::jsonb, $20
      )
      RETURNING *;
    `,
    [
      payload.orderId,
      payload.robotId,
      payload.robotName,
      payload.targetStation,
      payload.finalStatus,
      payload.normalizedStatus,
      payload.durationSeconds,
      payload.totalWaypoints,
      payload.interpolatedPoints,
      payload.pathDistanceMeters,
      payload.finalDistanceToGoalMeters,
      payload.finalSpeedMps,
      payload.missionComplete,
      payload.goalUuid ?? null,
      payload.actionResult ?? null,
      payload.lastFeedback ?? null,
      payload.timeline ?? null,
      payload.rawLogText,
      JSON.stringify(payload.rawPayload),
      payload.sourceTimestamp,
    ]
  );

  return result.rows[0];
};

export const saveProductionFmsBackendLog = async (
  payload: NormalizedFmsBackendLog
) => {
  const result = await wmsDbPool.query(
    `
      INSERT INTO wms_production_fms_backend_logs
      (
        order_id,
        robot_id,
        robot_name,
        station_id,
        station_name,
        station_type,
        station_position,
        graph_id,
        graph_name,
        graph_version,
        node_count,
        path_count,
        bezier_path_count,
        waypoint_count,
        total_distance_m,
        estimated_travel_time_s,
        mqtt_topic,
        payload_size_bytes,
        payload_size_formatted,
        payload_efficiency,
        raw_log_text,
        raw_payload,
        source_timestamp
      )
      VALUES
      (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
        $21, $22::jsonb, $23
      )
      RETURNING *;
    `,
    [
      payload.orderId,
      payload.robotId,
      payload.robotName,
      payload.stationId,
      payload.stationName,
      payload.stationType,
      payload.stationPosition ?? null,
      payload.graphId,
      payload.graphName,
      payload.graphVersion,
      payload.nodeCount,
      payload.pathCount,
      payload.bezierPathCount,
      payload.waypointCount,
      payload.totalDistanceMeters,
      payload.estimatedTravelTimeSeconds,
      payload.mqttTopic,
      payload.payloadSizeBytes,
      payload.payloadSizeFormatted,
      payload.payloadEfficiency,
      payload.rawLogText,
      JSON.stringify(payload.rawPayload),
      payload.sourceTimestamp,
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
  const [statusRes, recentRes, latestLifecycleRes, latestOrderRes] =
    await Promise.all([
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
    wmsDbPool.query(
      `
        SELECT
          task_id AS "taskId",
          status,
          pick_station AS "pickStation",
          drop_station AS "dropStation",
          robot_name AS "robotName",
          message,
          created_at AS "createdAt"
        FROM wms_production_tasks
        ORDER BY created_at DESC
        LIMIT 1;
      `
    ),
    wmsDbPool.query(
      `
        SELECT order_id
        FROM (
          SELECT order_id, created_at FROM wms_production_robot_backend_logs
          UNION ALL
          SELECT order_id, created_at FROM wms_production_fms_backend_logs
        ) combined
        ORDER BY created_at DESC
        LIMIT 1;
      `
    ),
    ]);

  const latestOrderId = latestOrderRes.rows[0]?.order_id ?? null;

  const [robotLogRes, fmsLogRes] = latestOrderId
    ? await Promise.all([
        wmsDbPool.query(
          `
            SELECT
              id,
              order_id AS "orderId",
              robot_id AS "robotId",
              robot_name AS "robotName",
              target_station AS "targetStation",
              final_status AS "finalStatus",
              normalized_status AS "normalizedStatus",
              duration_seconds AS "durationSeconds",
              total_waypoints AS "totalWaypoints",
              interpolated_points AS "interpolatedPoints",
              path_distance_m AS "pathDistanceMeters",
              final_distance_to_goal_m AS "finalDistanceToGoalMeters",
              final_speed_mps AS "finalSpeedMps",
              mission_complete AS "missionComplete",
              goal_uuid AS "goalUuid",
              action_result AS "actionResult",
              last_feedback AS "lastFeedback",
              timeline,
              raw_log_text AS "rawLogText",
              raw_payload AS "rawPayload",
              source_timestamp AS "sourceTimestamp",
              created_at AS "createdAt"
            FROM wms_production_robot_backend_logs
            WHERE order_id = $1
            ORDER BY created_at DESC
            LIMIT 1;
          `,
          [latestOrderId]
        ),
        wmsDbPool.query(
          `
            SELECT
              id,
              order_id AS "orderId",
              robot_id AS "robotId",
              robot_name AS "robotName",
              station_id AS "stationId",
              station_name AS "stationName",
              station_type AS "stationType",
              station_position AS "stationPosition",
              graph_id AS "graphId",
              graph_name AS "graphName",
              graph_version AS "graphVersion",
              node_count AS "nodeCount",
              path_count AS "pathCount",
              bezier_path_count AS "bezierPathCount",
              waypoint_count AS "waypointCount",
              total_distance_m AS "totalDistanceMeters",
              estimated_travel_time_s AS "estimatedTravelTimeSeconds",
              mqtt_topic AS "mqttTopic",
              payload_size_bytes AS "payloadSizeBytes",
              payload_size_formatted AS "payloadSizeFormatted",
              payload_efficiency AS "payloadEfficiency",
              raw_log_text AS "rawLogText",
              raw_payload AS "rawPayload",
              source_timestamp AS "sourceTimestamp",
              created_at AS "createdAt"
            FROM wms_production_fms_backend_logs
            WHERE order_id = $1
            ORDER BY created_at DESC
            LIMIT 1;
          `,
          [latestOrderId]
        ),
      ])
    : await Promise.all([
        wmsDbPool.query(
          `
            SELECT
              id,
              order_id AS "orderId",
              robot_id AS "robotId",
              robot_name AS "robotName",
              target_station AS "targetStation",
              final_status AS "finalStatus",
              normalized_status AS "normalizedStatus",
              duration_seconds AS "durationSeconds",
              total_waypoints AS "totalWaypoints",
              interpolated_points AS "interpolatedPoints",
              path_distance_m AS "pathDistanceMeters",
              final_distance_to_goal_m AS "finalDistanceToGoalMeters",
              final_speed_mps AS "finalSpeedMps",
              mission_complete AS "missionComplete",
              goal_uuid AS "goalUuid",
              action_result AS "actionResult",
              last_feedback AS "lastFeedback",
              timeline,
              raw_log_text AS "rawLogText",
              raw_payload AS "rawPayload",
              source_timestamp AS "sourceTimestamp",
              created_at AS "createdAt"
            FROM wms_production_robot_backend_logs
            ORDER BY created_at DESC
            LIMIT 1;
          `
        ),
        wmsDbPool.query(
          `
            SELECT
              id,
              order_id AS "orderId",
              robot_id AS "robotId",
              robot_name AS "robotName",
              station_id AS "stationId",
              station_name AS "stationName",
              station_type AS "stationType",
              station_position AS "stationPosition",
              graph_id AS "graphId",
              graph_name AS "graphName",
              graph_version AS "graphVersion",
              node_count AS "nodeCount",
              path_count AS "pathCount",
              bezier_path_count AS "bezierPathCount",
              waypoint_count AS "waypointCount",
              total_distance_m AS "totalDistanceMeters",
              estimated_travel_time_s AS "estimatedTravelTimeSeconds",
              mqtt_topic AS "mqttTopic",
              payload_size_bytes AS "payloadSizeBytes",
              payload_size_formatted AS "payloadSizeFormatted",
              payload_efficiency AS "payloadEfficiency",
              raw_log_text AS "rawLogText",
              raw_payload AS "rawPayload",
              source_timestamp AS "sourceTimestamp",
              created_at AS "createdAt"
            FROM wms_production_fms_backend_logs
            ORDER BY created_at DESC
            LIMIT 1;
          `
        ),
      ]);

  return {
    lifecycle: "production",
    statusSummary: statusRes.rows,
    recentTasks: recentRes.rows,
    latestLifecycleTask: latestLifecycleRes.rows[0] ?? null,
    latestRobotLog: robotLogRes.rows[0] ?? null,
    latestFmsLog: fmsLogRes.rows[0] ?? null,
  };
};
