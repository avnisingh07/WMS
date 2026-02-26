/* ==================== API BASES ==================== */

/**
 * WMS backend (scanner + WMS APIs + FMS proxy)
 */
const WMS_API = "http://10.74.77.26:8000";

/* ==================== SCANNER CONTROL ==================== */

export const startScanning = async () => {
  const res = await fetch(`${WMS_API}/start`, {
    method: "POST",
  });

  if (!res.ok) {
    throw new Error("Failed to start scanning");
  }
};

export const stopScanning = async () => {
  const res = await fetch(`${WMS_API}/stop`, {
    method: "POST",
  });

  if (!res.ok) {
    throw new Error("Failed to stop scanning");
  }
};

/* ==================== SCANNER STATS ==================== */

export const fetchStats = async () => {
  const res = await fetch(`${WMS_API}/stats`);

  if (!res.ok) {
    throw new Error("Failed to fetch stats");
  }

  return res.json();
};

/* ==================== WMS / WMS DB Test ==================== */

export const fetchInventory = async (page = 1, limit = 25) => {
  const url = `${WMS_API}/api/wms/inventory?page=${page}&limit=${limit}`;
  const res = await fetch(url);

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to fetch inventory: ${text}`);
  }

  const json = await res.json();
  // backend returns { status: 'ok', data: [...], total }
  return { rows: json.data ?? [], total: json.total ?? 0, page: json.page ?? page, pageSize: json.pageSize ?? limit };
};

export const fetchProductionInventory = async (page = 1, limit = 25) => {
  const url = `${WMS_API}/api/wms/production/inventory?page=${page}&limit=${limit}`;
  const res = await fetch(url);

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to fetch production inventory: ${text}`);
  }

  const json = await res.json();

  return {
    rows: json.data ?? [],
    total: json.total ?? 0,
    page: json.page ?? page,
    pageSize: json.pageSize ?? limit,
  };
};

/* ==================== WMS → FMS TASK ==================== */

/**
 * This payload MUST match:
 * POST /api/v1/wms/execute_task
 * in the FMS backend
 */


//Test task payload structure - this is what the frontend sends to the WMS backend, which then forwards to FMS
// Note: For production tasks, we have a different payload structure to accommodate pick/drop stations, so see WMSProductionTaskPayload and sendProductionActionToFMS below.
export interface WMSTaskPayload {
  task_id: string;
  action: string;
  target: {
    stationId: string;
  };
  priority: number;
}


// This function sends a task to the WMS backend, which then forwards it to FMS. The WMS backend will also create a task record in the WMS database and log the action. The frontend can use this function to create tasks that are executed by FMS.
export const sendActionToFMS = async (task: WMSTaskPayload) => {
  const res = await fetch(`${WMS_API}/api/wms/tasks/execute`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(task),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`FMS rejected task: ${errorText}`);
  }

  return res.json(); // ← THIS IS CRITICAL
};


//Production task has different target structure, so we define a separate payload type and function
//Note: We could also make the target structure more flexible to accommodate both types of tasks, but for clarity we keep them separate for now.
export interface WMSProductionTaskPayload {
  task_id: string;
  action: string;
  target: {
    pickStationId: string;
    dropStationId: string;
  };
  priority: number;
}


// Production task payload structure - frontend sends to WMS backend, WMS stores task in production table.
export const sendProductionActionToFMS = async (task: WMSProductionTaskPayload) => {
  console.log("➡️ Sending production payload via WMS backend:", task);

  const res = await fetch(`${WMS_API}/api/wms/tasks/production`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(task),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Production task creation failed: ${errorText}`);
  }

  return res.json();
};


// This function creates a task directly in the WMS DB without going through FMS - useful for testing and for QR code creation
// Note: This does NOT trigger any FMS action, it just creates a task record in the WMS database with status 'CREATED'. The frontend can use this to create tasks that can then be accepted and executed via FMS separately.
export const createTaskInWMS = async (
  task: WMSTaskPayload & { source: "QR" | "MANUAL" }
) => {
  const res = await fetch(`${WMS_API}/api/wms/tasks`, {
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
// This is a simple endpoint to check if the FMS is reachable and responding. The WMS backend will use this to determine if it can forward tasks to FMS, and the frontend can use it to show FMS status.

export const checkFMSHealth = async (): Promise<"online" | "offline"> => {
  try {
    const res = await fetch(`${WMS_API}/api/wms/health/fms`);
    const data = await res.json();
    return data.status === "OK" ? "online" : "offline";
  } catch {
    return "offline";
  }
};
