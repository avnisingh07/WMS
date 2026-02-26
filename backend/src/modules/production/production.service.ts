import { createActionLog } from "../logs/log.repository";
import {
  createProductionTaskRecord,
  fetchProductionInventory,
  fetchProductionMonitoring,
  saveProductionResponse,
  updateProductionTaskStatus,
} from "./production.repository";
import { PRODUCTION_TASK_LIFECYCLE } from "./production.lifecycle";

interface FMSResponseInput {
  task_id: string;
  station: string;
  robotName: string;
  robotId: string;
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
    throw new Error("Invalid production task payload: task_id, pickStationId and dropStationId are required");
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

export const markProductionTaskAccepted = async (task_id: string) => {
  if (!task_id) {
    throw new Error("task_id required");
  }

  const task = await updateProductionTaskStatus(task_id, "ACCEPTED");

  await createActionLog({
    task_id,
    action: "MOVE",
    station_name: "UNKNOWN",
    status: "ACCEPTED",
    source: "FMS",
    message: "Production task accepted",
  });

  return task;
};

export const getProductionFmsHealth = async () => {
  const fmsResponse = await fetch(`${FMS_API_BASE}/api/v1/health`);
  const responseText = await fmsResponse.text();
  return {
    statusCode: fmsResponse.status,
    body: tryParseJson(responseText),
  };
};

export const validateAndSaveProductionResponse = async (payload: FMSResponseInput) => {
  const requiredFields: Array<keyof FMSResponseInput> = [
    "task_id",
    "station",
    "robotName",
    "robotId",
    "status",
  ];

  const missing = requiredFields.filter((field) => !payload[field]);
  if (missing.length > 0) {
    throw new Error(`Missing required fields: ${missing.join(", ")}`);
  }

  return saveProductionResponse(payload);
};

export const getProductionInventoryPage = (page: number, limit: number) => {
  return fetchProductionInventory(page, limit);
};

export const getProductionMonitoringSnapshot = async () => {
  const data = await fetchProductionMonitoring();
  return {
    ...data,
    lifecycleStates: [...PRODUCTION_TASK_LIFECYCLE],
  };
};
