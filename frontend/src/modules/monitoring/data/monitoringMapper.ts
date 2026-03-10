import {
  AnomalyAlert,
  DiagnosticEntry,
  TaskData,
  TaskState,
  TimelineEvent,
} from "./mockData";

type Mode = "test" | "production";

const asNumber = (value: unknown, fallback = 0): number => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return fallback;
};

const asString = (value: unknown, fallback = ""): string => {
  if (typeof value === "string" && value.trim().length > 0) {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return fallback;
};

const asIso = (value: unknown): string | null => {
  const text = asString(value, "");
  if (!text) {
    return null;
  }
  const ms = Date.parse(text);
  if (Number.isNaN(ms)) {
    return null;
  }
  return new Date(ms).toISOString();
};

const pickFirst = (...values: unknown[]): unknown => {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }
  return undefined;
};

const toTaskState = (value: unknown): TaskState => {
  const status = asString(value, "CREATED").toUpperCase();

  if (["COMPLETED", "SUCCEEDED", "SUCCESS"].includes(status)) {
    return "COMPLETED";
  }
  if (["ABORTED", "FAILED", "CANCELLED", "ERROR"].includes(status)) {
    return "ABORTED";
  }
  if (["EXECUTING", "IN_PROGRESS", "PICKING", "DROPPING", "RUNNING"].includes(status)) {
    return "EXECUTING";
  }
  if (["DISPATCHED", "ACCEPTED", "QUEUED", "PENDING"].includes(status)) {
    return "DISPATCHED";
  }
  return "CREATED";
};

const timelineEvent = (
  id: string,
  source: "WMS" | "FMS" | "ROBOT",
  state: string,
  timestamp: string,
  detail?: string
): TimelineEvent => ({
  id,
  source,
  state,
  timestamp,
  duration: null,
  detail,
  reported: true,
});

const addDurations = (events: TimelineEvent[]): TimelineEvent[] => {
  const sorted = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  return sorted.map((event, index) => {
    if (index === 0) {
      return event;
    }
    const previous = sorted[index - 1];
    const delta = new Date(event.timestamp).getTime() - new Date(previous.timestamp).getTime();
    return {
      ...event,
      duration: Number.isFinite(delta) && delta >= 0 ? delta : null,
    };
  });
};

const buildDiagnostics = (
  snapshot: any,
  currentState: TaskState,
  normalizedStatus: string
): DiagnosticEntry[] => {
  const diagnostics: DiagnosticEntry[] = [];
  const statusSummary = Array.isArray(snapshot?.statusSummary)
    ? snapshot.statusSummary
    : [];

  for (const row of statusSummary) {
    const status = asString(row?.status, "UNKNOWN");
    const count = asNumber(row?.count, 0);
    diagnostics.push({
      level: status === "ERROR" || status === "FAILED" ? "error" : "info",
      source: "WMS",
      timestamp: new Date().toISOString(),
      message: `WMS status summary: ${status} = ${count}`,
    });
  }

  if (
    asString(snapshot?.latestRobotLog?.finalStatus).toUpperCase() === "ABORTED" &&
    normalizedStatus.toUpperCase() === "SUCCEEDED"
  ) {
    diagnostics.push({
      level: "warning",
      source: "ROBOT",
      timestamp: asIso(snapshot?.latestRobotLog?.createdAt) ?? new Date().toISOString(),
      message: "Robot returned ABORTED near goal; normalized to SUCCEEDED.",
    });
  }

  if (currentState === "ABORTED" && normalizedStatus.toUpperCase() !== "SUCCEEDED") {
    diagnostics.push({
      level: "error",
      source: "ROBOT",
      timestamp: asIso(snapshot?.latestRobotLog?.createdAt) ?? new Date().toISOString(),
      message: "Navigation ended in ABORTED state.",
    });
  }

  if (!snapshot?.latestRobotLog && !snapshot?.latestFmsLog) {
    diagnostics.push({
      level: "warning",
      source: "WMS",
      timestamp: new Date().toISOString(),
      message: "No robot/FMS logs ingested yet for monitoring.",
    });
  }

  return diagnostics;
};

const buildAnomalies = (
  distanceToGoal: number,
  speed: number,
  currentState: TaskState
): AnomalyAlert[] => {
  const anomalies: AnomalyAlert[] = [];

  if (currentState === "EXECUTING" && speed === 0 && distanceToGoal > 0.05) {
    anomalies.push({
      id: "zero-speed-distance-positive",
      type: "zero_speed",
      severity: "warning",
      message: `Speed is 0 m/s while distance to goal is ${distanceToGoal.toFixed(2)} m`,
      timestamp: new Date().toISOString(),
      durationSeconds: 0,
    });
  }

  return anomalies;
};

export const mapMonitoringSnapshotToTask = (
  snapshot: any,
  mode: Mode
): TaskData => {
  const latestRobot = snapshot?.latestRobotLog ?? null;
  const latestFms = snapshot?.latestFmsLog ?? null;
  const latestLifecycle = snapshot?.latestLifecycleTask ?? null;

  const rawRobot = latestRobot?.rawPayload ?? {};
  const rawFms = latestFms?.rawPayload ?? {};
  const robotCurrentPose = rawFms?.robot?.currentPosition ?? {};
  const robotLastFeedback =
    latestRobot?.lastFeedback ??
    rawRobot?.lastFeedback ??
    rawRobot?.last_feedback ??
    {};

  const taskId = asString(
    pickFirst(latestRobot?.orderId, latestFms?.orderId, latestLifecycle?.taskId),
    `${mode.toUpperCase()}-NO-DATA`
  );
  const robotId = asString(
    pickFirst(latestRobot?.robotId, latestFms?.robotId, latestLifecycle?.robotName),
    "UNKNOWN"
  );
  const normalizedStatus = asString(
    pickFirst(latestRobot?.normalizedStatus, latestRobot?.finalStatus, latestLifecycle?.status),
    "CREATED"
  );
  const currentState = toTaskState(normalizedStatus);

  const plannerEstimated = asNumber(latestFms?.estimatedTravelTimeSeconds, 0);
  const plannerActual = asNumber(latestRobot?.durationSeconds, 0);
  const elapsedFromLifecycle = latestLifecycle?.createdAt
    ? Math.max(
        0,
        Math.floor(
          (Date.now() - new Date(latestLifecycle.createdAt).getTime()) / 1000
        )
      )
    : 0;
  const elapsedTime = Math.max(plannerActual, elapsedFromLifecycle);

  const fmsTimestamp =
    asIso(latestFms?.sourceTimestamp) ?? asIso(latestFms?.createdAt);
  const robotTimestamp =
    asIso(latestRobot?.sourceTimestamp) ?? asIso(latestRobot?.createdAt);
  const lifecycleTimestamp = asIso(latestLifecycle?.createdAt);
  const nowIso = new Date().toISOString();

  const events: TimelineEvent[] = [];

  if (lifecycleTimestamp) {
    events.push(
      timelineEvent(
        "wms-lifecycle",
        "WMS",
        asString(latestLifecycle?.status, "CREATED"),
        lifecycleTimestamp,
        asString(
          pickFirst(
            latestLifecycle?.dropStation
              ? `${latestLifecycle?.pickStation} -> ${latestLifecycle?.dropStation}`
              : latestLifecycle?.station,
            latestLifecycle?.message
          ),
          "Lifecycle update"
        )
      )
    );
  }

  if (fmsTimestamp) {
    events.push(
      timelineEvent(
        "fms-path",
        "FMS",
        "PATH_PLANNED",
        fmsTimestamp,
        `Waypoints=${asNumber(latestFms?.waypointCount, 0)}, Distance=${asNumber(
          latestFms?.totalDistanceMeters,
          0
        ).toFixed(2)}m`
      )
    );
  }

  if (robotTimestamp) {
    events.push(
      timelineEvent(
        "robot-result",
        "ROBOT",
        asString(pickFirst(latestRobot?.finalStatus, latestRobot?.normalizedStatus), "UNKNOWN"),
        robotTimestamp,
        `Dist=${asNumber(latestRobot?.finalDistanceToGoalMeters, 0).toFixed(3)}m, Speed=${asNumber(
          latestRobot?.finalSpeedMps,
          0
        ).toFixed(3)}m/s`
      )
    );
  }

  const timeline = addDurations(events.length > 0 ? events : [
    timelineEvent("wms-empty", "WMS", "CREATED", nowIso, "Waiting for incoming logs"),
  ]);

  const speed = asNumber(
    pickFirst(latestRobot?.finalSpeedMps, robotLastFeedback?.speed),
    0
  );
  const distanceToGoal = asNumber(
    pickFirst(
      latestRobot?.finalDistanceToGoalMeters,
      robotLastFeedback?.distance_to_goal
    ),
    0
  );
  const poseX = asNumber(robotCurrentPose?.x, NaN);
  const poseY = asNumber(robotCurrentPose?.y, NaN);
  const poseYaw = asNumber(
    pickFirst(robotCurrentPose?.theta, robotCurrentPose?.yaw),
    NaN
  );

  const diagnostics = buildDiagnostics(snapshot, currentState, normalizedStatus);
  const anomalies = buildAnomalies(distanceToGoal, speed, currentState);

  return {
    taskId,
    robotId,
    currentState,
    elapsedTime,
    result: normalizedStatus,
    abortReason:
      currentState === "ABORTED"
        ? asString(
            pickFirst(
              latestLifecycle?.message,
              latestRobot?.rawLogText,
              "Robot reported an abort condition."
            ),
            "Robot reported an abort condition."
          )
        : undefined,
    timeline,
    robot: {
      robotId,
      navigationState: asString(
        pickFirst(latestRobot?.finalStatus, latestRobot?.normalizedStatus),
        "UNKNOWN"
      ),
      pose: {
        x: Number.isFinite(poseX) ? poseX : null,
        y: Number.isFinite(poseY) ? poseY : null,
        yaw: Number.isFinite(poseYaw) ? poseYaw : null,
      },
      poseAvailable:
        Number.isFinite(poseX) && Number.isFinite(poseY) && Number.isFinite(poseYaw),
      speed,
      distanceToGoal,
      actionServerStatus: asString(
        pickFirst(rawRobot?.actionServerStatus, rawRobot?.action_server_status),
        "UNKNOWN"
      ),
    },
    planner: {
      pathLength: asNumber(
        pickFirst(latestFms?.totalDistanceMeters, latestRobot?.pathDistanceMeters),
        0
      ),
      waypoints: Math.max(
        0,
        Math.trunc(
          asNumber(
            pickFirst(latestFms?.waypointCount, latestRobot?.totalWaypoints),
            0
          )
        )
      ),
      interpolatedPoints: Math.max(
        0,
        Math.trunc(asNumber(latestRobot?.interpolatedPoints, 0))
      ),
      estimatedTime: plannerEstimated,
      actualTime: plannerActual,
    },
    diagnostics,
    anomalies,
  };
};
