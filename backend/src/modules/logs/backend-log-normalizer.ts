type GenericRecord = Record<string, unknown>;

export interface NormalizedRobotBackendLog {
  orderId: string;
  robotId: string | null;
  robotName: string | null;
  targetStation: string | null;
  finalStatus: string | null;
  normalizedStatus: string | null;
  durationSeconds: number | null;
  totalWaypoints: number | null;
  interpolatedPoints: number | null;
  pathDistanceMeters: number | null;
  finalDistanceToGoalMeters: number | null;
  finalSpeedMps: number | null;
  missionComplete: boolean | null;
  goalUuid: unknown;
  actionResult: unknown;
  lastFeedback: unknown;
  timeline: unknown;
  rawLogText: string | null;
  rawPayload: GenericRecord;
  sourceTimestamp: string | null;
}

export interface NormalizedFmsBackendLog {
  orderId: string;
  robotId: string | null;
  robotName: string | null;
  stationId: string | null;
  stationName: string | null;
  stationType: string | null;
  stationPosition: unknown;
  graphId: string | null;
  graphName: string | null;
  graphVersion: string | null;
  nodeCount: number | null;
  pathCount: number | null;
  bezierPathCount: number | null;
  waypointCount: number | null;
  totalDistanceMeters: number | null;
  estimatedTravelTimeSeconds: number | null;
  mqttTopic: string | null;
  payloadSizeBytes: number | null;
  payloadSizeFormatted: string | null;
  payloadEfficiency: string | null;
  rawLogText: string | null;
  rawPayload: GenericRecord;
  sourceTimestamp: string | null;
}

const isRecord = (value: unknown): value is GenericRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const toRecordOrThrow = (value: unknown, message: string): GenericRecord => {
  if (!isRecord(value)) {
    throw new Error(message);
  }
  return value;
};

const getByPath = (obj: GenericRecord, path: string): unknown => {
  const keys = path.split(".");
  let current: unknown = obj;

  for (const key of keys) {
    if (!isRecord(current) || !(key in current)) {
      return undefined;
    }
    current = current[key];
  }

  return current;
};

const pickFirst = (obj: GenericRecord, paths: string[]): unknown => {
  for (const path of paths) {
    const value = getByPath(obj, path);
    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }
  return undefined;
};

const asString = (value: unknown): string | null => {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return null;
};

const asNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const asInteger = (value: unknown): number | null => {
  const numberValue = asNumber(value);
  if (numberValue === null) {
    return null;
  }
  return Math.trunc(numberValue);
};

const asBoolean = (value: unknown): boolean | null => {
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "string") {
    if (value.toLowerCase() === "true") {
      return true;
    }
    if (value.toLowerCase() === "false") {
      return false;
    }
  }
  return null;
};

const asIsoTimestamp = (value: unknown): string | null => {
  const maybeString = asString(value);
  if (!maybeString) {
    return null;
  }
  const time = Date.parse(maybeString);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
};

const parseOrderIdFromRawLog = (rawLogText: string | null): string | null => {
  if (!rawLogText) {
    return null;
  }

  const match = rawLogText.match(/order_[a-zA-Z0-9_]+/);
  return match ? match[0] : null;
};

const parsePayload = (input: unknown): GenericRecord => {
  const body = toRecordOrThrow(input, "Request body must be a JSON object");
  const nestedPayload = body.payload;
  if (isRecord(nestedPayload)) {
    return nestedPayload;
  }
  return body;
};

export const normalizeRobotBackendLogPayload = (
  input: unknown
): NormalizedRobotBackendLog => {
  const payload = parsePayload(input);
  const rawLogText = asString(
    pickFirst(payload, ["rawLogText", "raw_log_text", "logText", "logs"])
  );

  const orderId =
    asString(
      pickFirst(payload, [
        "orderId",
        "order_id",
        "navigation.orderId",
        "result.orderId",
      ])
    ) ?? parseOrderIdFromRawLog(rawLogText);

  if (!orderId) {
    throw new Error(
      "Missing required field: orderId (or include it in rawLogText)"
    );
  }

  return {
    orderId,
    robotId: asString(
      pickFirst(payload, ["robotId", "robot_id", "robot.id", "robot.robotId"])
    ),
    robotName: asString(
      pickFirst(payload, ["robotName", "robot_name", "robot.name"])
    ),
    targetStation: asString(
      pickFirst(payload, ["targetStation", "target_station", "station", "goalStation"])
    ),
    finalStatus: asString(pickFirst(payload, ["finalStatus", "final_status", "status"])),
    normalizedStatus: asString(
      pickFirst(payload, ["normalizedStatus", "normalized_status"])
    ),
    durationSeconds: asNumber(
      pickFirst(payload, ["durationSeconds", "duration_seconds", "duration"])
    ),
    totalWaypoints: asInteger(
      pickFirst(payload, ["totalWaypoints", "total_waypoints", "waypointCount"])
    ),
    interpolatedPoints: asInteger(
      pickFirst(payload, ["interpolatedPoints", "interpolated_points", "pathPointCount"])
    ),
    pathDistanceMeters: asNumber(
      pickFirst(payload, ["pathDistanceMeters", "path_distance_m", "totalDistance", "total_distance"])
    ),
    finalDistanceToGoalMeters: asNumber(
      pickFirst(payload, [
        "finalDistanceToGoal",
        "final_distance_to_goal",
        "lastFeedback.distance_to_goal",
        "last_feedback.distance_to_goal",
      ])
    ),
    finalSpeedMps: asNumber(
      pickFirst(payload, ["finalSpeed", "final_speed", "lastFeedback.speed", "last_feedback.speed"])
    ),
    missionComplete: asBoolean(pickFirst(payload, ["missionComplete", "mission_complete"])),
    goalUuid: pickFirst(payload, ["goalUuid", "goal_uuid"]) ?? null,
    actionResult: pickFirst(payload, ["actionResult", "action_result", "result"]) ?? null,
    lastFeedback: pickFirst(payload, ["lastFeedback", "last_feedback", "feedback"]) ?? null,
    timeline: pickFirst(payload, ["timeline", "statusTimeline", "status_timeline"]) ?? null,
    rawLogText,
    rawPayload: payload,
    sourceTimestamp: asIsoTimestamp(
      pickFirst(payload, ["timestamp", "sourceTimestamp", "source_timestamp"])
    ),
  };
};

export const normalizeFmsBackendLogPayload = (
  input: unknown
): NormalizedFmsBackendLog => {
  const payload = parsePayload(input);
  const rawLogText = asString(
    pickFirst(payload, ["rawLogText", "raw_log_text", "logText", "logs"])
  );

  const orderId =
    asString(pickFirst(payload, ["orderId", "order_id", "task_id", "taskId"])) ??
    parseOrderIdFromRawLog(rawLogText);

  if (!orderId) {
    throw new Error(
      "Missing required field: orderId (or include it in rawLogText)"
    );
  }

  return {
    orderId,
    robotId: asString(
      pickFirst(payload, ["robotId", "robot_id", "robot.id", "robot.robotId"])
    ),
    robotName: asString(
      pickFirst(payload, ["robotName", "robot_name", "robot.name"])
    ),
    stationId: asString(
      pickFirst(payload, ["stationId", "station_id", "station.id", "station._id"])
    ),
    stationName: asString(
      pickFirst(payload, ["stationName", "station_name", "station.name"])
    ),
    stationType: asString(
      pickFirst(payload, ["stationType", "station_type", "station.type"])
    ),
    stationPosition:
      pickFirst(payload, ["stationPosition", "station_position", "station.position"]) ??
      null,
    graphId: asString(pickFirst(payload, ["graphId", "graph_id", "graph.id"])),
    graphName: asString(pickFirst(payload, ["graphName", "graph_name", "graph.name"])),
    graphVersion: asString(
      pickFirst(payload, ["graphVersion", "graph_version", "graph.version"])
    ),
    nodeCount: asInteger(pickFirst(payload, ["nodeCount", "node_count", "graph.nodeCount"])),
    pathCount: asInteger(pickFirst(payload, ["pathCount", "path_count", "graph.pathCount"])),
    bezierPathCount: asInteger(
      pickFirst(payload, ["bezierPathCount", "bezier_path_count", "graph.bezierPathCount"])
    ),
    waypointCount: asInteger(
      pickFirst(payload, ["waypointCount", "waypoint_count", "pathInfo.waypointCount"])
    ),
    totalDistanceMeters: asNumber(
      pickFirst(payload, ["totalDistance", "total_distance", "pathInfo.totalDistance"])
    ),
    estimatedTravelTimeSeconds: asNumber(
      pickFirst(payload, [
        "estimatedTravelTime",
        "estimated_travel_time",
        "pathInfo.estimatedTravelTime",
      ])
    ),
    mqttTopic: asString(pickFirst(payload, ["mqttTopic", "mqtt_topic"])),
    payloadSizeBytes: asInteger(
      pickFirst(payload, ["payloadSizeBytes", "payload_size_bytes", "payloadSize.bytes"])
    ),
    payloadSizeFormatted: asString(
      pickFirst(payload, [
        "payloadSizeFormatted",
        "payload_size_formatted",
        "payloadSize.formatted",
      ])
    ),
    payloadEfficiency: asString(
      pickFirst(payload, ["payloadEfficiency", "payload_efficiency", "payloadSize.efficiency"])
    ),
    rawLogText,
    rawPayload: payload,
    sourceTimestamp: asIsoTimestamp(
      pickFirst(payload, ["timestamp", "sourceTimestamp", "source_timestamp"])
    ),
  };
};
