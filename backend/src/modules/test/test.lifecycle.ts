export const TEST_TASK_LIFECYCLE = [
  "CREATED",
  "PENDING",
  "ACCEPTED",
  "IN_PROGRESS",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
  "ERROR",
] as const;

export type TestTaskStatus = (typeof TEST_TASK_LIFECYCLE)[number];
