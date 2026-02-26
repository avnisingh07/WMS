export const PRODUCTION_TASK_LIFECYCLE = [
  "CREATED",
  "QUEUED",
  "ACCEPTED",
  "PICKING",
  "DROPPING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
  "ERROR",
] as const;

export type ProductionTaskStatus = (typeof PRODUCTION_TASK_LIFECYCLE)[number];
