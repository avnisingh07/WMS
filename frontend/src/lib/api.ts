const API_BASE = "http://localhost:8000";

/* -------------------- SCANNER CONTROL -------------------- */

export const startScanning = async () => {
  const res = await fetch(`${API_BASE}/start`, {
    method: "POST",
  });

  if (!res.ok) {
    throw new Error("Failed to start scanning");
  }
};

export const stopScanning = async () => {
  const res = await fetch(`${API_BASE}/stop`, {
    method: "POST",
  });

  if (!res.ok) {
    throw new Error("Failed to stop scanning");
  }
};

/* -------------------- STATS -------------------- */

export const fetchStats = async () => {
  const res = await fetch(`${API_BASE}/stats`);

  if (!res.ok) {
    throw new Error("Failed to fetch stats");
  }

  return res.json();
};

/* -------------------- WMS → FMS ACTION -------------------- */

export interface WMSTaskPayload {
  task_id: string;
  action: string;
  target: string;
  priority: number;
}

export const sendActionToFMS = async (task: WMSTaskPayload) => {
  const res = await fetch(`${API_BASE}/send_action`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(task),
  });

  if (!res.ok) {
    throw new Error("Failed to send task to FMS");
  }

  return res.json();
};

/* -------------------- FMS -------------------- */

export const checkFMSHealth = async (): Promise<"online" | "offline"> => {
  try {
    const res = await fetch("http://localhost:8000/fms/health");
    const data = await res.json();
    return data.status === "online" ? "online" : "offline";
  } catch {
    return "offline";
  }
};

