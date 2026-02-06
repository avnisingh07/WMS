import { createWmsTask } from "./task.repository";
import { createActionLog } from "../logs/log.repository";

interface CreateTaskInput {
  task_id: string;
  action: string;
  target: {
    stationId: string;
  };
  priority?: number;
  source?: "QR" | "MANUAL";
}

export async function createTask(payload: CreateTaskInput) {
  const { task_id, action, target, priority, source } = payload;

  if (!task_id || !action || !target?.stationId) {
    throw new Error("Invalid task payload");
  }

  const task = await createWmsTask({
    task_id,
    action,
    station_name: target.stationId,
    priority: priority ?? 1,
  });

  await createActionLog({
    task_id,
    action,
    station_name: target.stationId,
    status: "CREATED",
    source: source ?? "UNKNOWN",
    message: "Task created in WMS",
  });

  return task;
}
