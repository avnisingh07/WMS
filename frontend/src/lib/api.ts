const API_BASE = "http://localhost:8000";

export const startScanning = async () => {
  const res = await fetch(`${API_BASE}/start`, { method: "POST" });
  if (!res.ok) throw new Error("Failed to start");
};

export const stopScanning = async () => {
  const res = await fetch(`${API_BASE}/stop`, { method: "POST" });
  if (!res.ok) throw new Error("Failed to stop");
};

export const fetchStats = async () => {
  const res = await fetch(`${API_BASE}/stats`);
  if (!res.ok) throw new Error("Failed to fetch stats");
  return res.json();
};
