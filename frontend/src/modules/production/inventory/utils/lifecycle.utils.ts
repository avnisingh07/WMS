import { TaskLifecycleEvent } from "../types/inventory.types";

const VALID = new Set([
  "CREATED",
  "PENDING",
  "ASSIGNED",
  "IN_PROGRESS",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
]);

export const condenseLifecycle = (events: TaskLifecycleEvent[]) => {
  const result: (TaskLifecycleEvent & { stage: string })[] = [];

  for (const e of events) {
    const status = (e.status || "").toUpperCase();
    if (!VALID.has(status)) continue;

    if (!result.length || result[result.length - 1].status !== status) {
      result.push({ ...e, stage: status });
    }
  }

  return result;
};