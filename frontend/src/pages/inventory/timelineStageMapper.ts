export type TimelineStage = {
  key: string;
  label: string;
  timestamp: string;
  status: string;
};

export const mapEventsToStages = (events: any[]): TimelineStage[] => {
  const stages: Record<string, TimelineStage> = {};

  for (const e of events) {
    const status = (e.status || "").toUpperCase();
    const action = (e.action || "").toUpperCase();

    if (status.includes("NAVIGATING_TO_PICK")) {
      stages["MOVE_TO_PICK"] = {
        key: "MOVE_TO_PICK",
        label: "Moving to Pick Station",
        timestamp: e.created_at,
        status,
      };
    }

    if (status.includes("AT_PICK")) {
      stages["AT_PICK"] = {
        key: "AT_PICK",
        label: "At Pick Station",
        timestamp: e.created_at,
        status,
      };
    }

    if (action.includes("PICK") && action.includes("COMPLETE")) {
      stages["PICK_DONE"] = {
        key: "PICK_DONE",
        label: "Picking Completed",
        timestamp: e.created_at,
        status,
      };
    }

    if (status.includes("NAVIGATING_TO_DROP")) {
      stages["MOVE_TO_DROP"] = {
        key: "MOVE_TO_DROP",
        label: "Moving to Drop Station",
        timestamp: e.created_at,
        status,
      };
    }

    if (status.includes("AT_DROP")) {
      stages["AT_DROP"] = {
        key: "AT_DROP",
        label: "At Drop Station",
        timestamp: e.created_at,
        status,
      };
    }

    if (status.includes("DOCKING") || status.includes("DOCK")) {
      stages["DOCKING"] = {
        key: "DOCKING",
        label: "Docking at Drop",
        timestamp: e.created_at,
        status,
      };
    }

    if (["COMPLETED", "FAILED", "CANCELLED"].includes(status)) {
      stages["FINAL"] = {
        key: "FINAL",
        label:
          status === "COMPLETED"
            ? "Task Completed"
            : status === "FAILED"
            ? "Task Failed"
            : "Task Cancelled",
        timestamp: e.created_at,
        status,
      };
    }
  }

  return Object.values(stages).sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
};

export const ensureFinalStage = (stages: TimelineStage[], row: any) => {
  const last = stages[stages.length - 1];
  const rowStatus = (row.status || "").toUpperCase();

  if (!rowStatus) return stages;

  if (!last || last.status !== rowStatus) {
    const fallbackTimestamp = last?.timestamp ?? row.created_at;
    stages.push({
      key: "FINAL",
      label:
        rowStatus === "COMPLETED"
          ? "Task Completed"
          : rowStatus === "FAILED"
          ? "Task Failed"
          : rowStatus === "CANCELLED"
          ? "Task Cancelled"
          : "Task Update",
      timestamp: fallbackTimestamp,
      status: rowStatus,
    });
  }

  return stages;
};
