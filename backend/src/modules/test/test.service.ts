import { createActionLog } from "../logs/log.repository";
import {
  createTestTaskRecord,
  fetchTestInventory,
  fetchTestMonitoring,
  saveTestFmsBackendLog,
  saveTestRobotBackendLog,
  saveTestResponse,
  updateTestTaskStatus,
} from "./test.repository";
import {
  normalizeFmsBackendLogPayload,
  normalizeRobotBackendLogPayload,
} from "../logs/backend-log-normalizer";
import { TEST_TASK_LIFECYCLE } from "./test.lifecycle";

interface FMSResponseInput {
  task_id: string;
  station: string;
  robotName: string;
  status: string;
  message?: string;
}

const FMS_API_BASE = process.env.FMS_API_URL || "http://localhost:8056";

const tryParseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

export const createTestTask = async (payload: {
  task_id: string;
  action: string;
  target: { stationId?: string };
  priority?: number;
  source?: "QR" | "MANUAL";
}) => {
  const stationId = payload.target?.stationId;
  if (!payload.task_id || !payload.action || !stationId) {
    throw new Error("Invalid test task payload: task_id, action and target.stationId are required");
  }

  const task = await createTestTaskRecord({
    task_id: payload.task_id,
    action: payload.action,
    stationId,
    priority: payload.priority ?? 1,
  });

  await createActionLog({
    task_id: payload.task_id,
    action: payload.action,
    station_name: stationId,
    status: "CREATED",
    source: payload.source ?? "UNKNOWN",
    message: "Test task created",
  });

  return task;
};

export const markTestTaskAccepted = async (task_id: string) => {
  if (!task_id) {
    throw new Error("task_id required");
  }

  const task = await updateTestTaskStatus(task_id, "ACCEPTED");

  await createActionLog({
    task_id,
    action: "MOVE",
    station_name: "UNKNOWN",
    status: "ACCEPTED",
    source: "FMS",
    message: "Test task accepted",
  });

  return task;
};

export const executeTestTaskViaFms = async (payload: {
  task_id: string;
  action: string;
  target: { stationId?: string };
  priority?: number;
}) => {
  const stationId = payload.target?.stationId;
  if (!payload.task_id || !payload.action || !stationId) {
    throw new Error("Invalid test execute payload: task_id, action and target.stationId are required");
  }

  const fmsResponse = await fetch(`${FMS_API_BASE}/api/v1/wms/execute_task`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      task_id: payload.task_id,
      action: payload.action,
      target: { stationId },
      priority: payload.priority ?? 1,
    }),
  });

  const responseText = await fmsResponse.text();
  const responseBody = tryParseJson(responseText);

  if (!fmsResponse.ok) {
    const err = new Error("FMS rejected test task");
    (err as any).status = fmsResponse.status;
    (err as any).details = responseBody;
    throw err;
  }

  return { statusCode: fmsResponse.status, body: responseBody };
};

export const getTestFmsHealth = async () => {
  const fmsResponse = await fetch(`${FMS_API_BASE}/api/v1/health`);
  const responseText = await fmsResponse.text();
  return {
    statusCode: fmsResponse.status,
    body: tryParseJson(responseText),
  };
};

export const validateAndSaveTestResponse = async (payload: FMSResponseInput) => {
  const requiredFields: Array<keyof FMSResponseInput> = [
    "task_id",
    "station",
    "robotName",
    "status",
  ];

  const missing = requiredFields.filter((field) => !payload[field]);
  if (missing.length > 0) {
    throw new Error(`Missing required fields: ${missing.join(", ")}`);
  }

  return saveTestResponse(payload);
};

export const validateAndSaveTestRobotBackendLog = async (payload: unknown) => {
  const normalized = normalizeRobotBackendLogPayload(payload);
  return saveTestRobotBackendLog(normalized);
};

export const validateAndSaveTestFmsBackendLog = async (payload: unknown) => {
  const normalized = normalizeFmsBackendLogPayload(payload);
  return saveTestFmsBackendLog(normalized);
};

export const getTestInventoryPage = (page: number, limit: number) => {
  return fetchTestInventory(page, limit);
};

export const getTestMonitoringSnapshot = async () => {
  const data = await fetchTestMonitoring();
  return {
    ...data,
    lifecycleStates: [...TEST_TASK_LIFECYCLE],
  };
};
