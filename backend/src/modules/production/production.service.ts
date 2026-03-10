import { createActionLog } from "../logs/log.repository";
import {
  createProductionTaskRecord,
  fetchProductionInventory,
  fetchProductionMonitoring,
  saveProductionFmsBackendLog,
  saveProductionRobotBackendLog,
  saveProductionResponse,
  updateProductionTaskStatus,
} from "./production.repository";
import {
  normalizeFmsBackendLogPayload,
  normalizeRobotBackendLogPayload,
} from "../logs/backend-log-normalizer";
import { PRODUCTION_TASK_LIFECYCLE } from "./production.lifecycle";

interface FMSResponseInput {
  task_id: string;
  station: string;
  robotName: string;
  status: string;
  message?: string;
}

const FMS_API_BASE =
  process.env.FMS_API_URL || "http://10.74.77.26:8056";

const FMS_TRANSPORT_URL =
  process.env.FMS_TRANSPORT_URL ||
  `${FMS_API_BASE}/api/v1/transport`;

const tryParseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const firstNonEmpty = (...values: unknown[]): string | undefined => {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return undefined;
};

const normalizeDispatchResponse = (raw: unknown): unknown => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return raw;
  }

  const root = raw as Record<string, any>;
  const nested = root.data && typeof root.data === "object" ? (root.data as Record<string, any>) : {};

  return {
    ...root,
    robotName:
      firstNonEmpty(root.robotName, root.robot_name, root.robot, nested.robotName, nested.robot_name, nested.robot) ||
      null,
    robotId: firstNonEmpty(root.robotId, root.robot_id, nested.robotId, nested.robot_id) || null,
    status:
      firstNonEmpty(root.status, root.task_status, root.state, nested.status, nested.task_status, nested.state) ||
      null,
    message: firstNonEmpty(root.message, root.detail, nested.message, nested.detail) || root.message || null,
  };
};

/* ============================================================
   1️⃣ CREATE + DISPATCH PRODUCTION TASK
============================================================ */

export const createProductionTask = async (payload: {
  task_id: string;
  action?: string;
  target: { pickStationId?: string; dropStationId?: string };
  priority?: number;
  source?: "QR" | "MANUAL";
}) => {
  const pickStationId = payload.target?.pickStationId;
  const dropStationId = payload.target?.dropStationId;

  if (!payload.task_id || !pickStationId || !dropStationId) {
    throw new Error(
      "Invalid production task payload: task_id, pickStationId and dropStationId are required"
    );
  }

  const task = await createProductionTaskRecord({
    task_id: payload.task_id,
    action: payload.action ?? "MOVE",
    pickStationId,
    dropStationId,
    priority: payload.priority ?? 1,
  });

  await createActionLog({
    task_id: payload.task_id,
    action: payload.action ?? "MOVE",
    station_name: `${pickStationId} -> ${dropStationId}`,
    status: "CREATED",
    source: payload.source ?? "MANUAL",
    message: "Production task created",
  });

  return task;
};

export const executeProductionTaskViaFms = async (payload: {
  task_id: string;
  action?: string;
  target: { pickStationId?: string; dropStationId?: string };
  priority?: number;
}) => {
  const pickStationId = payload.target?.pickStationId;
  const dropStationId = payload.target?.dropStationId;

  if (!payload.task_id || !pickStationId || !dropStationId) {
    throw new Error("Invalid production execute payload: task_id, pickStationId and dropStationId are required");
  }

  const response = await fetch(FMS_TRANSPORT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      pickStationId,
      dropStationId,
    }),
  });

  const responseText = await response.text();
  const responseBody = tryParseJson(responseText);

  if (!response.ok) {
    const err = new Error("FMS rejected production task");
    (err as any).status = response.status;
    (err as any).details = responseBody;
    throw err;
  }

  return { statusCode: response.status, body: normalizeDispatchResponse(responseBody) };
};

/* ============================================================
   2️⃣ MARK TASK ACCEPTED (Optional explicit FMS acknowledgment)
============================================================ */

export const markProductionTaskAccepted = async (task_id: string) => {
  if (!task_id) {
    throw new Error("task_id required");
  }

  const task = await updateProductionTaskStatus(task_id, "ACCEPTED");

  await createActionLog({
    task_id,
    action: "PICK_DROP",
    station_name: "UNKNOWN",
    status: "ACCEPTED",
    source: "FMS",
    message: "Production task accepted",
  });

  return task;
};

/* ============================================================
   3️⃣ FMS HEALTH CHECK
============================================================ */

export const getProductionFmsHealth = async () => {
  const response = await fetch(`${FMS_API_BASE}/api/v1/health`);
  const responseText = await response.text();

  return {
    statusCode: response.status,
    body: tryParseJson(responseText),
  };
};

/* ============================================================
   4️⃣ FMS CALLBACK VALIDATION + SAVE
============================================================ */

export const validateAndSaveProductionResponse = async (
  payload: FMSResponseInput
) => {
  const requiredFields: Array<keyof FMSResponseInput> = [
    "task_id",
    "station",
    "robotName",
    "status",
  ];

  const missing = requiredFields.filter(
    (field) => !payload[field]
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing required fields: ${missing.join(", ")}`
    );
  }

  /* Persist callback */
  const saved = await saveProductionResponse(payload);

  /* Update lifecycle status from FMS */
  await updateProductionTaskStatus(payload.task_id, payload.status);

  await createActionLog({
    task_id: payload.task_id,
    action: "PICK_DROP",
    station_name: payload.station,
    status: payload.status,
    source: "FMS",
    message: payload.message ?? "FMS status update",
  });

  return saved;
};

export const validateAndSaveProductionRobotBackendLog = async (
  payload: unknown
) => {
  const normalized = normalizeRobotBackendLogPayload(payload);
  return saveProductionRobotBackendLog(normalized);
};

export const validateAndSaveProductionFmsBackendLog = async (
  payload: unknown
) => {
  const normalized = normalizeFmsBackendLogPayload(payload);
  return saveProductionFmsBackendLog(normalized);
};

/* ============================================================
   5️⃣ PRODUCTION INVENTORY (ISOLATED)
============================================================ */

export const getProductionInventoryPage = (
  page: number,
  limit: number
) => {
  return fetchProductionInventory(page, limit);
};

/* ============================================================
   6️⃣ PRODUCTION MONITORING SNAPSHOT (ISOLATED)
============================================================ */

export const getProductionMonitoringSnapshot = async () => {
  const data = await fetchProductionMonitoring();

  return {
    ...data,
    lifecycleStates: [...PRODUCTION_TASK_LIFECYCLE],
  };
};
