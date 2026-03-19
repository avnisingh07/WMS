import { wmsDbPool } from "../shared/infrastructure/db";

const FMS_API_BASE = process.env.FMS_API_URL || "http://10.74.77.26:8056";
const FMS_TRANSPORT_URL =
  process.env.FMS_TRANSPORT_URL || `${FMS_API_BASE}/api/v1/transport`;
const FMS_TASK_DETAILS_URL = `${FMS_TRANSPORT_URL}/dashboard/tasks`;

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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const parseArgs = () => {
  const args = process.argv.slice(2);
  const map = new Map<string, string>();
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (!arg.startsWith("--")) continue;
    const key = arg.replace(/^--/, "");
    const next = args[i + 1];
    if (!next || next.startsWith("--")) {
      map.set(key, "true");
      continue;
    }
    map.set(key, next);
    i += 1;
  }
  return map;
};

const main = async () => {
  const args = parseArgs();
  const limit = Number(args.get("limit") ?? "0");
  const sleepMs = Number(args.get("sleep") ?? "150");
  const dryRun = args.get("dry-run") === "true";

  const query = `
    SELECT id, task_id, fms_task_id, robot_id, robot_name
    FROM wms_production_tasks
    WHERE fms_task_id IS NOT NULL
      AND (
        robot_id IS NULL OR robot_id = ''
        OR robot_name IS NULL OR robot_name = ''
        OR robot_name ILIKE 'UNKNOWN'
        OR robot_name ~ '^[0-9]+$'
      )
    ORDER BY created_at DESC
    ${limit > 0 ? "LIMIT $1" : ""};
  `;

  const rowsRes = await wmsDbPool.query(query, limit > 0 ? [limit] : []);
  const rows = rowsRes.rows as Array<{
    id: number;
    task_id: string;
    fms_task_id: string;
    robot_id: string | null;
    robot_name: string | null;
  }>;

  console.log(
    `[Backfill] Found ${rows.length} task(s) missing robot_id/name`
  );

  let updated = 0;
  let skipped = 0;

  for (const row of rows) {
    const fmsTaskId = row.fms_task_id;
    if (!fmsTaskId) {
      skipped += 1;
      continue;
    }

    try {
      const res = await fetch(`${FMS_TASK_DETAILS_URL}/${fmsTaskId}`);
      if (!res.ok) {
        console.warn(`[Backfill] ${fmsTaskId} -> ${res.status}`);
        skipped += 1;
        await sleep(sleepMs);
        continue;
      }

      const json = await res.json();
      const taskData = json?.data;
      if (!taskData) {
        skipped += 1;
        await sleep(sleepMs);
        continue;
      }

      const robotSource =
        taskData.robot ??
        taskData.robotInfo ??
        taskData.robot_info ??
        taskData.assignedRobot ??
        taskData.assigned_robot;
      const robotObj =
        robotSource && typeof robotSource === "object" ? robotSource : null;
      const robotScalar =
        typeof robotSource === "string" || typeof robotSource === "number"
          ? robotSource
          : undefined;

      const robotId =
        firstNonEmpty(
          taskData.robotId,
          taskData.robot_id,
          robotObj?.id,
          robotObj?.robotId,
          robotObj?.robot_id,
          robotScalar
        ) ?? null;

      const robotName =
        firstNonEmpty(
          taskData.robotName,
          taskData.robot_name,
          robotObj?.name,
          robotObj?.robotName,
          robotObj?.robot_name
        ) ?? null;

      if (!robotId && !robotName) {
        skipped += 1;
        await sleep(sleepMs);
        continue;
      }

      if (dryRun) {
        console.log(
          `[Dry Run] ${fmsTaskId} -> robot_id=${robotId ?? "-"}, robot_name=${
            robotName ?? "-"
          }`
        );
        updated += 1;
        await sleep(sleepMs);
        continue;
      }

      await wmsDbPool.query(
        `
        UPDATE wms_production_tasks
        SET
          robot_id = COALESCE(NULLIF($2,''), robot_id),
          robot_name = COALESCE(NULLIF($3,''), robot_name),
          updated_at = NOW()
        WHERE fms_task_id = $1;
        `,
        [fmsTaskId, robotId ?? null, robotName ?? null]
      );

      updated += 1;
    } catch (err) {
      console.warn(`[Backfill] ${fmsTaskId} -> error`, err);
      skipped += 1;
    }

    await sleep(sleepMs);
  }

  console.log(
    `[Backfill] Done. Updated=${updated}, Skipped=${skipped}, Total=${rows.length}`
  );
};

main()
  .catch((err) => {
    console.error("[Backfill] Failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await wmsDbPool.end();
    } catch {
      // ignore
    }
  });
