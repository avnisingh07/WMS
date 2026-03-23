/**
 * production.poller.ts (optimized version)
 *
 * Efficient lifecycle synchronization with FMS.
 *
 * Improvements over naive polling:
 * - Fetch lifecycle only when status changes
 * - Avoid repeated calls for terminal tasks
 * - Maintain in-memory status cache
 */

import { ingestFmsLifecycle } from "./production.repository";

/* ---------------------------------------------------------
   FMS Base URL
--------------------------------------------------------- */

const FMS_BASE =
  process.env.FMS_TRANSPORT_URL ??
  "http://10.74.77.26:8056/api/v1/transport";

/* Overview endpoint */
const FMS_OVERVIEW_URL = `${FMS_BASE}/dashboard/overview`;

/* Lifecycle endpoint */
const FMS_TASK_DETAILS_URL = `${FMS_BASE}/dashboard/tasks`;

/* Terminal states */
const TERMINAL_STATUSES = new Set([
  "COMPLETED",
  "FAILED",
  "CANCELLED",
  "ERROR"
]);

const normalizeTransportStatus = (status?: string | null): string => {
  const raw = (status ?? "").toUpperCase();
  if (!raw) return "PENDING";
  if (raw.includes("COMPLETED") || raw.includes("SUCCEEDED") || raw.includes("DONE")) return "COMPLETED";
  if (raw.includes("CANCELLED") || raw.includes("CANCELED")) return "CANCELLED";
  if (raw.includes("FAILED") || raw.includes("ERROR") || raw.includes("ABORTED")) return "FAILED";
  if (raw.includes("STOPPED")) return "STOPPED";
  if (raw.includes("PENDING") || raw.includes("QUEUED")) return "PENDING";
  if (raw.includes("NAVIGATING") || raw.includes("MOVING") || raw.includes("ACTIVE") || raw.includes("IN_PROGRESS")) {
    return "IN_PROGRESS";
  }
  if (raw.includes("ASSIGNED")) return "ASSIGNED";
  return raw;
};

/*
Cache of last known task statuses.

Example:
{
  "TRANS-123": "ASSIGNED",
  "TRANS-456": "NAVIGATING_TO_PICK"
}
*/
const taskStatusCache = new Map<string, string>();

const firstNonEmpty = (...values: unknown[]): string | undefined => {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return undefined;
};

/**
 * Start optimized poller
 */
export const startFmsStatusPoller = (intervalMs = 2000) => {

  console.log(`[FMS Poller] Started — polling every ${intervalMs}ms`);

  const poll = async () => {

    try {

      /* -------------------------------------------------
         STEP 1: Fetch overview (cheap API)
      -------------------------------------------------- */

      const overviewRes = await fetch(FMS_OVERVIEW_URL);

      if (!overviewRes.ok) return;

      const overviewJson = await overviewRes.json();

      const activeTasks: any[] =
        overviewJson?.data?.activeTasks ?? [];

      for (const task of activeTasks) {

        const fmsTaskId = task?.taskId;
        const currentStatus = task?.status;

        if (!fmsTaskId || !currentStatus) continue;

        const previousStatus = taskStatusCache.get(fmsTaskId);

        /*
        Skip lifecycle fetch if status has not changed
        */

        if (previousStatus === currentStatus) continue;

        /*
        Update cache
        */

        taskStatusCache.set(fmsTaskId, currentStatus);

        /*
        Stop polling if terminal
        */

        if (TERMINAL_STATUSES.has(currentStatus)) {
          console.log(
            `[FMS Poller] Task ${fmsTaskId} reached terminal state: ${currentStatus}`
          );
        }

        /* -------------------------------------------------
           STEP 2: Fetch lifecycle only when needed
        -------------------------------------------------- */

        const detailRes = await fetch(
          `${FMS_TASK_DETAILS_URL}/${fmsTaskId}`
        );

        if (!detailRes.ok) continue;

        const detailJson = await detailRes.json();

        const taskData = detailJson?.data;

        if (!taskData) continue;

        const robotSource =
          taskData.robot ??
          taskData.robotInfo ??
          taskData.robot_info ??
          taskData.assignedRobot ??
          taskData.assigned_robot;
        const robotObj = robotSource && typeof robotSource === "object" ? robotSource : null;
        const robotScalar =
          typeof robotSource === "string" || typeof robotSource === "number" ? robotSource : undefined;

        const robotId = firstNonEmpty(
          taskData.robotId,
          taskData.robot_id,
          robotObj?.id,
          robotObj?.robotId,
          robotObj?.robot_id,
          robotScalar
        ) ?? null;

        const robotName = firstNonEmpty(
          taskData.robotName,
          taskData.robot_name,
          robotObj?.name,
          robotObj?.robotName,
          robotObj?.robot_name
        ) ?? null;

        /* -------------------------------------------------
           STEP 3: Ingest lifecycle into WMS
        -------------------------------------------------- */

        await ingestFmsLifecycle({
          taskId: taskData.taskId,
          status: normalizeTransportStatus(taskData.status),
          pickStationId: taskData.pickStationId,
          dropStationId: taskData.dropStationId,
          robotId,
          robotName,
          events: taskData.events ?? []
        });

      }

    } catch (err) {
      console.warn("[FMS Poller] Error:", err);
    }

  };

  /* Run immediately */

  poll();

  /* Continue polling */

  return setInterval(poll, intervalMs);
};
