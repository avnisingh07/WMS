import { linkFmsTaskId } from "./production.repository";
import { createActionLog } from "../logs/log.repository";
import {
  createProductionTaskRecord,
  fetchProductionInventory,
  fetchProductionMonitoring,
  saveProductionResponse,
  updateProductionTaskStatus,
  updateProductionTaskStatusByFmsId
} from "./production.repository";
//import { PRODUCTION_TASK_LIFECYCLE } from "./production.lifecycle";

interface FMSResponseInput {
  task_id: string;
  station: string;
  robotName: string;
  robotId?: string | null;
  status: string;
  message?: string;
}

const FMS_API_BASE =
  process.env.FMS_API_URL || "http://10.74.77.26:8056";

const FMS_TRANSPORT_URL =
  process.env.FMS_TRANSPORT_URL ||
  `${FMS_API_BASE}/api/v1/transport`;

const FMS_DASHBOARD_URL = 
  `${FMS_API_BASE}/api/v1/transport/dashboard/overview`;

const tryParseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const firstNonEmpty = (...values: unknown[]): string | undefined => {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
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

  const robotSource =
    root.robot ??
    nested.robot ??
    root.robotInfo ??
    nested.robotInfo ??
    root.robot_info ??
    nested.robot_info;
  const robotObj = robotSource && typeof robotSource === "object" ? (robotSource as Record<string, any>) : null;
  const robotScalar =
    typeof robotSource === "string" || typeof robotSource === "number" ? robotSource : undefined;

  return {
    ...root,
    robotName:
      firstNonEmpty(
        root.robotName,
        root.robot_name,
        nested.robotName,
        nested.robot_name,
        robotObj?.name,
        robotObj?.robotName,
        robotObj?.robot_name
      ) || null,
    robotId:
      firstNonEmpty(
        root.robotId,
        root.robot_id,
        nested.robotId,
        nested.robot_id,
        robotObj?.id,
        robotObj?.robotId,
        robotObj?.robot_id,
        robotScalar
      ) || null,
    status:
      firstNonEmpty(root.status, root.task_status, root.state, nested.status, nested.task_status, nested.state) ||
      null,
    message: firstNonEmpty(root.message, root.detail, nested.message, nested.detail) || root.message || null,
  };
};

/* ============================================================
   1️⃣ CREATE + DISPATCH PRODUCTION TASK
============================================================ */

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
    body: JSON.stringify({ pickStationId, dropStationId }),
  });

  const responseText = await response.text();
  const responseBody = tryParseJson(responseText);

  if (!response.ok) {
    await updateProductionTaskStatus(payload.task_id, "FAILED");
    const err = new Error("FMS rejected production task");
    (err as any).status = response.status;
    (err as any).details = responseBody;
    throw err;
  }

  const normalized = normalizeDispatchResponse(responseBody) as any;

  // ✅ Extract FMS's taskId — check all common field names
  const fmsTaskId =
    normalized?.taskId ??
    normalized?.task_id ??
    normalized?.data?.taskId ??
    normalized?.data?.task_id ??
    null;

  // ✅ Link FMS taskId to WMS row + set status to PENDING
  await linkFmsTaskId(payload.task_id, fmsTaskId, "PENDING");

  await createActionLog({
  task_id: payload.task_id,
  action: payload.action ?? "MOVE",
  status: "PENDING",
  source: "FMS",
  message: `Dispatched to FMS. FMS taskId: ${fmsTaskId ?? "unknown"}`,
  pick_station: pickStationId,
  drop_station: dropStationId,
  fms_task_id: fmsTaskId
});

  return { statusCode: response.status, body: normalized };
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
  status: "ACCEPTED",
  source: "FMS",
  message: "Production task accepted",
  pick_station: null,
  drop_station: null,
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

  await createActionLog({
  task_id: payload.task_id,
  action: "PICK_DROP",
  status: payload.status,
  source: "FMS",
  message: payload.message ?? "FMS status update",
  pick_station: payload.station,
  drop_station: null,
});

  return saved;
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

// export const getProductionMonitoringSnapshot = async () => {
//   const data = await fetchProductionMonitoring();

//   return {
//     ...data,
//     lifecycleStates: [...PRODUCTION_TASK_LIFECYCLE],
//   };
// };

export const createProductionTask = async (payload: {
  task_id: string;
  action?: string;
  target: { pickStationId: string; dropStationId: string };  // ← matches frontend shape
  priority?: number;
}) => {
  const pickStationId = payload.target?.pickStationId;
  const dropStationId = payload.target?.dropStationId;

  if (!payload.task_id || !pickStationId || !dropStationId) {
    throw new Error(
      "Invalid production payload: task_id, pickStationId and dropStationId are required"
    );
  }

  return createProductionTaskRecord({
    task_id: payload.task_id,
    action: payload.action ?? "MOVE",
    pickStationId,
    dropStationId,
    priority: payload.priority ?? 1,
  });
};

export const syncFmsTaskStatuses = async (): Promise<void> => {
  let res: globalThis.Response;

  try {
    res = await fetch(FMS_DASHBOARD_URL);
  } catch {
    // FMS unreachable — skip silently, try again next interval
    return;
  }

  if (!res.ok) return;

  const json = await res.json();
  const activeTasks: Array<{
    taskId: string;
    status: string;
    robotId?: string;
  }> = json?.data?.activeTasks ?? [];

  for (const task of activeTasks) {
    await updateProductionTaskStatusByFmsId(
      task.taskId,
      task.status,
      task.robotId ?? null
    );
  }
};
