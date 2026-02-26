const TEST_API = "http://10.74.77.26:8000/api/test";

export interface TestTaskPayload {
  task_id: string;
  action: string;
  target: { stationId: string };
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

export const checkTestFMSHealth = async (): Promise<"online" | "offline"> => {
  try {
    const res = await fetch(`${TEST_API}/health/fms`);
    const data = await res.json();
    return data.status === "OK" ? "online" : "offline";
  } catch {
    return "offline";
  }
};

export const sendTestActionToFMS = async (task: TestTaskPayload) => {
  const res = await fetch(`${TEST_API}/tasks/execute`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(task),
  });

  if (!res.ok) {
    throw new Error(await res.text());
  }

  return res.json();
};

export const saveTestTaskResponse = async (response: TaskResponsePayload) => {
  const res = await fetch(`${TEST_API}/response`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ response }),
  });

  if (!res.ok) {
    throw new Error(await res.text());
  }
};

export const fetchTestInventory = async (page = 1, limit = 25) => {
  const res = await fetch(`${TEST_API}/inventory?page=${page}&limit=${limit}`);
  if (!res.ok) {
    throw new Error(await res.text());
  }
  const json = await res.json();
  return {
    rows: json.data ?? [],
    total: json.total ?? 0,
    page: json.page ?? page,
    pageSize: json.pageSize ?? limit,
  };
};

export const fetchTestMonitoring = async () => {
  const res = await fetch(`${TEST_API}/monitoring`);
  if (!res.ok) {
    throw new Error(await res.text());
  }
  return res.json();
};
