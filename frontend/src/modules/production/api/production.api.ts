const PRODUCTION_API = "http://10.74.77.26:8000/api/production";

type ProductionInventoryApiRow = {
  id: number;
  task_id: string;
  pick_station?: string | null;
  drop_station?: string | null;
  robotName?: string | null;
  robot_name?: string | null;
  status?: string | null;
  message?: string | null;
  created_at: string;
};

const normalizeProductionInventoryRow = (row: ProductionInventoryApiRow) => ({
  id: row.id,
  task_id: row.task_id,
  pick_station: row.pick_station ?? undefined,
  drop_station: row.drop_station ?? undefined,
  robotName: row.robotName ?? row.robot_name ?? "UNKNOWN",
  status: row.status ?? "UNKNOWN",
  message: row.message ?? undefined,
  created_at: row.created_at,
});

export interface ProductionTaskPayload {
  task_id: string;
  action: string;
  target: { pickStationId: string; dropStationId: string };
  priority: number;
}

export interface TaskResponsePayload {
  task_id: string;
  station: string;
  robotName: string;
  robotId: string;
  status: string;
  message?: string;
}

export const checkProductionFMSHealth = async (): Promise<"online" | "offline"> => {
  try {
    const res = await fetch(`${PRODUCTION_API}/health/fms`);
    const data = await res.json();
    return data.status === "OK" ? "online" : "offline";
  } catch {
    return "offline";
  }
};

export const createProductionTask = async (task: ProductionTaskPayload) => {
  const res = await fetch(`${PRODUCTION_API}/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(task),
  });

  if (!res.ok) {
    throw new Error(await res.text());
  }

  return res.json();
};

export const sendProductionActionToFMS = async (task: ProductionTaskPayload) => {
  const res = await fetch(`${PRODUCTION_API}/tasks/execute`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(task),
  });

  if (!res.ok) {
    throw new Error(await res.text());
  }

  return res.json();
};

export const saveProductionTaskResponse = async (response: TaskResponsePayload) => {
  const res = await fetch(`${PRODUCTION_API}/response`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ response }),
  });

  if (!res.ok) {
    throw new Error(await res.text());
  }
};

export const fetchProductionInventory = async (page = 1, limit = 25) => {
  const res = await fetch(`${PRODUCTION_API}/inventory?page=${page}&limit=${limit}`);
  if (!res.ok) {
    throw new Error(await res.text());
  }

  const json = await res.json();
  const rows = Array.isArray(json.data)
    ? (json.data as ProductionInventoryApiRow[]).map(normalizeProductionInventoryRow)
    : [];

  return {
    rows,
    total: json.total ?? 0,
    page: json.page ?? page,
    pageSize: json.pageSize ?? limit,
  };
};

export const fetchProductionMonitoring = async () => {
  const res = await fetch(`${PRODUCTION_API}/monitoring`);
  if (!res.ok) {
    throw new Error(await res.text());
  }
  return res.json();
};
