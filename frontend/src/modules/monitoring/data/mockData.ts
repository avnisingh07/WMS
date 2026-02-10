export type TaskState = 'CREATED' | 'DISPATCHED' | 'EXECUTING' | 'COMPLETED' | 'ABORTED';
export type LayerSource = 'WMS' | 'FMS' | 'ROBOT';

export interface TimelineEvent {
  id: string;
  source: LayerSource;
  state: string;
  timestamp: string;
  duration: number | null; // ms
  detail?: string;
  reported: boolean; // true = actually received, false = inferred/assumed
}

export interface RobotPose {
  x: number | null;
  y: number | null;
  yaw: number | null;
}

export interface RobotState {
  robotId: string;
  navigationState: string;
  pose: RobotPose;
  poseAvailable: boolean;
  speed: number;
  distanceToGoal: number;
  actionServerStatus: string;
}

export interface AnomalyAlert {
  id: string;
  type: 'distance_increasing' | 'zero_speed' | 'stalled_execution';
  severity: 'warning' | 'critical';
  message: string;
  timestamp: string;
  durationSeconds?: number;
}

export interface PlannerData {
  pathLength: number;
  waypoints: number;
  interpolatedPoints: number;
  estimatedTime: number;
  actualTime: number;
}

export interface DiagnosticEntry {
  level: 'error' | 'warning' | 'info';
  timestamp: string;
  message: string;
  source: LayerSource;
}

export interface TaskData {
  taskId: string;
  robotId: string;
  currentState: TaskState;
  elapsedTime: number; // seconds
  result: string;
  abortReason?: string; // elevated abort reason
  timeline: TimelineEvent[];
  robot: RobotState;
  planner: PlannerData;
  diagnostics: DiagnosticEntry[];
  anomalies: AnomalyAlert[];
}

/** Layer descriptions for operator clarity */
export const LAYER_AUTHORITY: Record<LayerSource, string> = {
  WMS: "Business / Task Lifecycle",
  FMS: "Planning & Dispatch",
  ROBOT: "Execution Reality",
};

export const mockTask: TaskData = {
  taskId: "TSK-20260210-0047",
  robotId: "AMR-003",
  currentState: "EXECUTING",
  elapsedTime: 142,
  result: "IN_PROGRESS",
  timeline: [
    { id: "e1", source: "WMS", state: "TASK_CREATED", timestamp: "2026-02-10T14:22:01.120Z", duration: null, detail: "Pick order #8842 from zone A3", reported: true },
    { id: "e2", source: "WMS", state: "TASK_DISPATCHED", timestamp: "2026-02-10T14:22:01.340Z", duration: 220, detail: "Assigned to AMR-003", reported: true },
    { id: "e3", source: "FMS", state: "PATH_PLANNED", timestamp: "2026-02-10T14:22:01.890Z", duration: 550, detail: "12 waypoints, 34.2m path", reported: true },
    { id: "e4", source: "FMS", state: "NAV_STARTED", timestamp: "2026-02-10T14:22:02.100Z", duration: 210, detail: "Navigation initiated", reported: true },
    { id: "e5", source: "ROBOT", state: "GOAL_ACCEPTED", timestamp: "2026-02-10T14:22:02.350Z", duration: 250, detail: "Action server accepted goal", reported: true },
    { id: "e6", source: "ROBOT", state: "EXECUTING", timestamp: "2026-02-10T14:22:02.500Z", duration: 150, detail: "Moving to first waypoint", reported: true },
  ],
  robot: {
    robotId: "AMR-003",
    navigationState: "NAVIGATING",
    pose: { x: 12.45, y: -3.82, yaw: 1.27 },
    poseAvailable: true,
    speed: 0.85,
    distanceToGoal: 18.7,
    actionServerStatus: "ACTIVE",
  },
  planner: {
    pathLength: 34.2,
    waypoints: 12,
    interpolatedPoints: 248,
    estimatedTime: 160,
    actualTime: 142,
  },
  diagnostics: [
    { level: "warning", timestamp: "2026-02-10T14:23:45.100Z", message: "Speed dropped below 0.1 m/s for 3.2s near waypoint 5", source: "ROBOT" },
    { level: "info", timestamp: "2026-02-10T14:22:02.100Z", message: "Navigation controller switched to DWB planner", source: "FMS" },
    { level: "warning", timestamp: "2026-02-10T14:23:50.800Z", message: "Progress timeout threshold at 80% — monitoring", source: "FMS" },
    { level: "info", timestamp: "2026-02-10T14:22:01.340Z", message: "Robot AMR-003 selected: closest idle unit", source: "WMS" },
  ],
  anomalies: [
    { id: "a1", type: "zero_speed", severity: "warning", message: "Speed = 0 m/s while 18.7m from goal", timestamp: "2026-02-10T14:23:45.100Z", durationSeconds: 3 },
  ],
};
