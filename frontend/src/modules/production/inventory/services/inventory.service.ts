const API_BASE = import.meta.env.VITE_API_BASE_URL;

export const fetchLifecycle = async (taskId: string) => {
  const res = await fetch(`${API_BASE}/api/production/tasks/${taskId}/timeline`);
  if (!res.ok) throw new Error("Lifecycle fetch failed");
  return res.json();
};