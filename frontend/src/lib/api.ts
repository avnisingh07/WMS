/* ==================== API BASES ==================== */

/**
 * Scanner / Vision service (QR camera, start/stop scanning)
 * This runs independently from FMS
 */
const SCANNER_API = "http://10.74.77.26:8000";

/**
 * Fleet Management System (FMS)
 * Handles navigation, stations, robots
 * ⚠️ Confirm port if different in your setup
 */
// const FMS_BACKEND_API = "http://localhost:4005";
const FMS_API = "http://10.74.77.26:8056";

/* ==================== SCANNER CONTROL ==================== */

export const startScanning = async () => {
  const res = await fetch(`${SCANNER_API}/start`, {
    method: "POST",
  });

  if (!res.ok) {
    throw new Error("Failed to start scanning");
  }
};

export const stopScanning = async () => {
  const res = await fetch(`${SCANNER_API}/stop`, {
    method: "POST",
  });

  if (!res.ok) {
    throw new Error("Failed to stop scanning");
  }
};

/* ==================== SCANNER STATS ==================== */

export const fetchStats = async () => {
  const res = await fetch(`${SCANNER_API}/stats`);

  if (!res.ok) {
    throw new Error("Failed to fetch stats");
  }

  return res.json();
};

/* ==================== WMS / WMS DB ==================== */

export const fetchInventory = async (page = 1, limit = 25) => {
  const url = `${SCANNER_API}/api/wms/inventory?page=${page}&limit=${limit}`;
  const res = await fetch(url);

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to fetch inventory: ${text}`);
  }

  const json = await res.json();
  // backend returns { status: 'ok', data: [...], total }
  return { rows: json.data ?? [], total: json.total ?? 0, page: json.page ?? page, pageSize: json.pageSize ?? limit };
};

/* ==================== WMS → FMS TASK ==================== */

/**
 * This payload MUST match:
 * POST /api/v1/wms/execute_task
 * in the FMS backend
 */
export interface WMSTaskPayload {
  task_id: string;
  action: string;
  target: {
    stationId: string;
  };
  priority: number;
}

export const sendActionToFMS = async (task: WMSTaskPayload) => {
  const res = await fetch(
    `${FMS_API}/api/v1/wms/execute_task`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(task),
    }
  );

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`FMS rejected task: ${errorText}`);
  }

  return res.json(); // ← THIS IS CRITICAL
};

export interface WMSProductionTaskPayload {
  task_id: string;
  action: string;
  target: {
    pickStationId: string;
    dropStationId: string;
  };
  priority: number;
}

export const sendProductionActionToFMS = async (task: WMSProductionTaskPayload) => {

  /* ---- FLATTEN PAYLOAD FOR FMS CONTRACT ---- */
  const payload = {
    task_id: task.task_id,
    action: "PICK_DROP", // Ensure correct action type
    pickStationId: task.target.pickStationId,
    dropStationId: task.target.dropStationId,
    priority: task.priority,
  };

  console.log("➡️ Sending flattened payload to FMS:", payload);

  const res = await fetch(`${FMS_API}/api/v1/fleet/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`FMS rejected production task: ${errorText}`);
  }

  return res.json();
};

export const createTaskInWMS = async (
  task: WMSTaskPayload & { source: "QR" | "MANUAL" }
) => {
  const res = await fetch("http://localhost:8056/api/v1/wms/execute_task", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(task),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`WMS task creation failed: ${errorText}`);
  }

  return res.json();
};



/* ==================== FMS HEALTH ==================== */

export const checkFMSHealth = async (): Promise<"online" | "offline"> => {
  try {
    const res = await fetch(`${FMS_API}/api/v1/health`);
    const data = await res.json();
    return data.status === "OK" ? "online" : "offline";
  } catch {
    return "offline";
  }
};
