import React, { useEffect } from "react";
import type { InventoryRow, OperationMode, TaskLifecycleEvent } from "../inventory.types";
import { formatDateOnly, formatTimeOnly, getDateKey, normalizeTimestamp } from "../inventory.utils";
import { ensureFinalStage, mapEventsToStages, TimelineStage } from "../timelineStageMapper";

type InventoryTimelineViewProps = {
    rows: InventoryRow[];
    operationMode: OperationMode;
    taskLifecycle: Record<string, TaskLifecycleEvent[]>;
    timelineLoading: Record<string, boolean>;
    onFetchLifecycle: (taskId: string) => void;
};

const getStageDotClass = (status: string) => {
    const normalized = (status || "").toUpperCase();
    if (normalized.includes("COMPLETED")) return "bg-emerald-500";
    if (normalized.includes("FAILED")) return "bg-rose-500";
    if (normalized.includes("CANCEL")) return "bg-orange-500";
    if (normalized.includes("DROP")) return "bg-sky-500";
    if (normalized.includes("PICK")) return "bg-amber-500";
    return "bg-muted-foreground";
};

const getFallbackStages = (row: InventoryRow): TimelineStage[] => {
    const status = (row.status || "").toUpperCase();

    if (status.includes("NAVIGATING_TO_PICK")) {
        return [{ key: "MOVE_TO_PICK", label: "Moving to Pick Station", timestamp: row.created_at, status }];
    }
    if (status.includes("AT_PICK")) {
        return [{ key: "AT_PICK", label: "At Pick Station", timestamp: row.created_at, status }];
    }
    if (status.includes("PICK")) {
        return [{ key: "PICK_DONE", label: "Picking Completed", timestamp: row.created_at, status }];
    }
    if (status.includes("NAVIGATING_TO_DROP")) {
        return [{ key: "MOVE_TO_DROP", label: "Moving to Drop Station", timestamp: row.created_at, status }];
    }
    if (status.includes("AT_DROP")) {
        return [{ key: "AT_DROP", label: "At Drop Station", timestamp: row.created_at, status }];
    }
    if (status.includes("DOCK")) {
        return [{ key: "DOCKING", label: "Docking at Drop", timestamp: row.created_at, status }];
    }

    const finalLabel = status.includes("COMPLETED")
        ? "Task Completed"
        : status.includes("FAILED")
        ? "Task Failed"
        : status.includes("CANCEL")
        ? "Task Cancelled"
        : "Task Update";

    return [{ key: "FINAL", label: finalLabel, timestamp: row.created_at, status }];
};

export default function InventoryTimelineView({
    rows,
    operationMode,
    taskLifecycle,
    timelineLoading,
    onFetchLifecycle,
}: InventoryTimelineViewProps) {
    useEffect(() => {
        if (operationMode !== "production") return;
        rows.forEach((row) => {
            if (!taskLifecycle[row.task_id] && !timelineLoading[row.task_id]) {
                onFetchLifecycle(row.task_id);
            }
        });
    }, [rows, operationMode, taskLifecycle, timelineLoading, onFetchLifecycle]);

    const grouped = rows.reduce((acc, r) => {
        const key = getDateKey(r.created_at);
        if (!acc[key]) acc[key] = { label: formatDateOnly(r.created_at), items: [] as InventoryRow[] };
        acc[key].items.push(r);
        return acc;
    }, {} as Record<string, { label: string; items: InventoryRow[] }>);

    const groups = Object.entries(grouped)
        .map(([key, value]) => {
            const sorted = [...value.items].sort(
                (a, b) =>
                    (normalizeTimestamp(b.created_at)?.getTime() ?? 0) -
                    (normalizeTimestamp(a.created_at)?.getTime() ?? 0)
            );
            const dateValue = normalizeTimestamp(sorted[0]?.created_at)?.getTime() ?? 0;
            return { key, label: value.label, items: sorted, dateValue };
        })
        .sort((a, b) => b.dateValue - a.dateValue);

    return (
        <div className="space-y-8">
            {groups.map((group) => (
                <div key={group.key}>
                    <div className="flex items-center gap-4">
                        <div className="rounded-lg border border-border bg-muted px-4 py-2 text-sm font-semibold text-foreground shadow">
                            {group.label}
                        </div>
                        <div className="h-px flex-1 bg-gradient-to-r from-border via-border/60 to-transparent" />
                        <div className="rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-semibold text-foreground/90">
                            {group.items.length} tasks
                        </div>
                    </div>

                    <div className="relative mt-4 pl-6">
                        <div className="absolute left-2 top-0 h-full w-px bg-gradient-to-b from-primary/40 via-border/60 to-transparent" />
                        <div className="space-y-4">
                            {group.items.map((row) => {
                                const rawEvents = taskLifecycle[row.task_id] || [];
                                const stages = rawEvents.length
                                    ? ensureFinalStage(mapEventsToStages(rawEvents), row)
                                    : getFallbackStages(row);
                                const isLoading = timelineLoading[row.task_id];

                                return (
                                    <div key={row.id} className="rounded-xl border border-border/70 bg-card/80 p-4 shadow-sm">
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="font-semibold text-foreground">{row.task_id}</div>
                                            {row.robotName && (
                                                <div className="text-xs text-muted-foreground">{row.robotName}</div>
                                            )}
                                        </div>

                                        {isLoading && rawEvents.length === 0 ? (
                                            <div className="mt-3 text-sm text-muted-foreground">Loading timeline...</div>
                                        ) : stages.length === 0 ? (
                                            <div className="mt-3 text-sm text-muted-foreground">No lifecycle events recorded yet</div>
                                        ) : (
                                            <div className="mt-4 space-y-3">
                                                {stages.map((stage, idx) => (
                                                    <div key={`${row.task_id}-${stage.key}-${idx}`} className="relative pl-6">
                                                        <div className="absolute left-1.5 top-1.5 h-3 w-3 rounded-full ring-4 ring-background "
                                                            >
                                                            <span className={`block h-3 w-3 rounded-full ${getStageDotClass(stage.status)}`} />
                                                        </div>
                                                        <div className="flex flex-col gap-1">
                                                            <div className="text-sm font-medium text-foreground">{stage.label}</div>
                                                            <div className="text-xs text-muted-foreground">
                                                                {formatTimeOnly(stage.timestamp)} • {formatDateOnly(stage.timestamp)}
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
