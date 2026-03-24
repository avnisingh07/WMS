import React from "react";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "../../../components/ui/table";
import type {
    InventoryRow,
    OperationMode,
    SortDirection,
    SortField,
    TaskLifecycleEvent,
} from "../inventory.types";
import {
    formatDateOnly,
    formatDuration,
    formatLifecycleStage,
    formatTimeOnly,
    getLifecycleStageKey,
    getRowStyle,
    getStatusDotClass,
    getStatusStyle,
    normalizeTimestamp,
    timeAgo,
} from "../inventory.utils";

type InventoryTableProps = {
    rows: InventoryRow[];
    operationMode: OperationMode;
    visibleColumns: {
        task_id: boolean;
        fms_task_id: boolean;
        station: boolean;
        pick_station: boolean;
        drop_station: boolean;
        robotId: boolean;
        robotName: boolean;
        status: boolean;
        message: boolean;
        created_at: boolean;
    };
    sortField: SortField;
    sortDirection: SortDirection;
    handleSort: (field: SortField) => void;
    selectedRows: Set<number>;
    selectAll: () => void;
    toggleRowSelection: (id: number) => void;
    toggleRowExpansion: (id: number, taskId: string) => void;
    expandedRows: Set<number>;
    visibleColumnCount: number;
    taskLifecycle: Record<string, TaskLifecycleEvent[]>;
    timelineLoading: Record<string, boolean>;
    highlightText: (text: string) => React.ReactNode;
    handleCancelTask: (row: InventoryRow) => void;
    canCancelTask: (row: InventoryRow) => boolean;
    cancelingTaskId: string | null;
};

export default function InventoryTable({
    rows,
    operationMode,
    visibleColumns,
    sortField,
    sortDirection,
    handleSort,
    selectedRows,
    selectAll,
    toggleRowSelection,
    toggleRowExpansion,
    expandedRows,
    visibleColumnCount,
    taskLifecycle,
    timelineLoading,
    highlightText,
    handleCancelTask,
    canCancelTask,
    cancelingTaskId,
}: InventoryTableProps) {
    return (
        <div className="overflow-x-auto rounded-lg border bg-card shadow-sm">
            <Table>
                <TableHeader>
                    <tr className="bg-muted text-foreground">
                        <TableHead className="w-10 text-foreground">
                            <input
                                type="checkbox"
                                checked={selectedRows.size === rows.length && rows.length > 0}
                                onChange={selectAll}
                                className="rounded border-border"
                            />
                        </TableHead>
                        <TableHead className="w-10 text-foreground"></TableHead>
                        {visibleColumns.task_id && (
                            <TableHead
                                className="cursor-pointer text-foreground transition-colors hover:bg-muted/80"
                                onClick={() => handleSort("task_id")}
                            >
                                <div className="flex items-center gap-2 font-semibold">
                                    Task ID
                                    {sortField === "task_id" && (
                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                    )}
                                </div>
                            </TableHead>
                        )}
                        {operationMode === "production" && visibleColumns.fms_task_id && (
                            <TableHead
                                className="cursor-pointer text-foreground transition-colors hover:bg-muted/80"
                                onClick={() => handleSort("fms_task_id")}
                            >
                                <div className="flex items-center gap-2 font-semibold">
                                    FMS Task ID
                                    {sortField === "fms_task_id" && (
                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                    )}
                                </div>
                            </TableHead>
                        )}
                        {operationMode === "test" && visibleColumns.station && (
                            <TableHead
                                className="cursor-pointer text-foreground transition-colors hover:bg-muted/80"
                                onClick={() => handleSort("station")}
                            >
                                <div className="flex items-center gap-2 font-semibold">
                                    Station
                                    {sortField === "station" && (
                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                    )}
                                </div>
                            </TableHead>
                        )}
                        {operationMode === "production" && visibleColumns.pick_station && (
                            <TableHead
                                className="cursor-pointer text-foreground transition-colors hover:bg-muted/80"
                                onClick={() => handleSort("pick_station")}
                            >
                                <div className="flex items-center gap-2 font-semibold">
                                    Pick Station
                                    {sortField === "pick_station" && (
                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                    )}
                                </div>
                            </TableHead>
                        )}
                        {operationMode === "production" && visibleColumns.drop_station && (
                            <TableHead
                                className="cursor-pointer text-foreground transition-colors hover:bg-muted/80"
                                onClick={() => handleSort("drop_station")}
                            >
                                <div className="flex items-center gap-2 font-semibold">
                                    Drop Station
                                    {sortField === "drop_station" && (
                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                    )}
                                </div>
                            </TableHead>
                        )}
                        {operationMode === "production" && visibleColumns.robotId && (
                            <TableHead
                                className="cursor-pointer text-foreground transition-colors hover:bg-muted/80"
                                onClick={() => handleSort("robotId")}
                            >
                                <div className="flex items-center gap-2 font-semibold">
                                    Robot ID
                                    {sortField === "robotId" && (
                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                    )}
                                </div>
                            </TableHead>
                        )}
                        {visibleColumns.robotName && (
                            <TableHead
                                className="cursor-pointer text-foreground transition-colors hover:bg-muted/80"
                                onClick={() => handleSort("robotName")}
                            >
                                <div className="flex items-center gap-2 font-semibold">
                                    Robot Name
                                    {sortField === "robotName" && (
                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                    )}
                                </div>
                            </TableHead>
                        )}
                        {visibleColumns.status && (
                            <TableHead
                                className="cursor-pointer text-foreground transition-colors hover:bg-muted/80"
                                onClick={() => handleSort("status")}
                            >
                                <div className="flex items-center gap-2 font-semibold">
                                    Status
                                    {sortField === "status" && (
                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                    )}
                                </div>
                            </TableHead>
                        )}
                        {visibleColumns.message && <TableHead className="font-semibold text-foreground">Message</TableHead>}
                        {visibleColumns.created_at && (
                            <TableHead
                                className="cursor-pointer text-foreground transition-colors hover:bg-muted/80"
                                onClick={() => handleSort("created_at")}
                            >
                                <div className="flex items-center gap-2 font-semibold">
                                    Created
                                    {sortField === "created_at" && (
                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                    )}
                                </div>
                            </TableHead>
                        )}
                        {operationMode === "production" && <TableHead className="text-foreground">Actions</TableHead>}
                    </tr>
                </TableHeader>
                <TableBody>
                    {rows.map((r) => (
                        <React.Fragment key={r.id}>
                            <TableRow
                                className={`transition-all duration-200 ${getRowStyle(r.status)} ${
                                    selectedRows.has(r.id) ? "ring-2 ring-primary/60 ring-inset" : ""
                                }`}
                            >
                                <TableCell>
                                    <input
                                        type="checkbox"
                                        checked={selectedRows.has(r.id)}
                                        onChange={() => toggleRowSelection(r.id)}
                                        className="rounded border-border text-primary focus:ring-2 focus:ring-ring"
                                    />
                                </TableCell>
                                <TableCell>
                                    <button
                                        onClick={() => toggleRowExpansion(r.id, r.task_id)}
                                        className="p-1 text-muted-foreground transition-colors hover:text-primary"
                                    >
                                        {expandedRows.has(r.id) ? "▼" : "▶"}
                                    </button>
                                </TableCell>
                                {visibleColumns.task_id && (
                                    <TableCell className="font-mono text-sm font-medium text-foreground">
                                        {highlightText(r.task_id)}
                                    </TableCell>
                                )}
                                {operationMode === "production" && visibleColumns.fms_task_id && (
                                    <TableCell className="font-mono text-sm text-foreground/90">
                                        {r.fms_task_id ? (
                                            highlightText(r.fms_task_id)
                                        ) : (
                                            <span className="text-muted-foreground/80 italic">-</span>
                                        )}
                                    </TableCell>
                                )}
                                {operationMode === "test" && visibleColumns.station && (
                                    <TableCell>
                                        <span className="text-foreground/90 font-medium">
                                            {highlightText(r.station ?? "UNKNOWN")}
                                        </span>
                                    </TableCell>
                                )}
                                {operationMode === "production" && visibleColumns.pick_station && (
                                    <TableCell>
                                        <span className="text-foreground/90 font-medium">
                                            {highlightText(r.pick_station ?? "UNKNOWN")}
                                        </span>
                                    </TableCell>
                                )}
                                {operationMode === "production" && visibleColumns.drop_station && (
                                    <TableCell>
                                        <span className="text-foreground/90 font-medium">
                                            {highlightText(r.drop_station ?? "UNKNOWN")}
                                        </span>
                                    </TableCell>
                                )}
                                {operationMode === "production" && visibleColumns.robotId && (
                                    <TableCell className="font-mono text-sm text-foreground/90">
                                        {r.robotId ? highlightText(r.robotId) : <span className="text-muted-foreground/80 italic">-</span>}
                                    </TableCell>
                                )}
                                {visibleColumns.robotName && (
                                    <TableCell>
                                        <div className="font-medium text-foreground">{highlightText(r.robotName)}</div>
                                    </TableCell>
                                )}
                                {visibleColumns.status && (
                                    <TableCell>
                                        <span className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${getStatusStyle(r.status)}`}>
                                            {r.status}
                                        </span>
                                    </TableCell>
                                )}
                                {visibleColumns.message && (
                                    <TableCell className="max-w-xs">
                                        <div className="truncate text-foreground/90">
                                            {r.message ?? <span className="text-muted-foreground/80 italic">-</span>}
                                        </div>
                                    </TableCell>
                                )}
                                {visibleColumns.created_at && (
                                    <TableCell className="text-sm">
                                        <div className="font-medium text-foreground">{formatDateOnly(r.created_at)}</div>
                                        <div className="text-xs text-muted-foreground">{formatTimeOnly(r.created_at)}</div>
                                    </TableCell>
                                )}
                                {operationMode === "production" && (
                                    <TableCell>
                                        <button
                                            type="button"
                                            onClick={() => handleCancelTask(r)}
                                            disabled={!canCancelTask(r) || cancelingTaskId !== null}
                                            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/20 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {cancelingTaskId === (r.fms_task_id ?? "") ? "Cancelling..." : "Cancel FMS Task"}
                                        </button>
                                    </TableCell>
                                )}
                            </TableRow>
                            {expandedRows.has(r.id) && (
                                <tr>
                                    <td colSpan={visibleColumnCount + (operationMode === "production" ? 3 : 2)}>
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <strong>Task ID</strong>
                                                    <div>{r.task_id}</div>
                                                </div>

                                                {operationMode === "production" && (
                                                    <div>
                                                        <strong>FMS Task ID</strong>
                                                        <div>{r.fms_task_id ?? "-"}</div>
                                                    </div>
                                                )}

                                                <div>
                                                    <strong>Robot ID</strong>
                                                    <div>{r.robotId ?? "-"}</div>
                                                </div>

                                                <div>
                                                    <strong>Robot Name</strong>
                                                    <div>{r.robotName}</div>
                                                </div>

                                                <div>
                                                    <strong>Pick Station</strong>
                                                    <div>{r.pick_station}</div>
                                                </div>

                                                <div>
                                                    <strong>Drop Station</strong>
                                                    <div>{r.drop_station}</div>
                                                </div>
                                            </div>

                                            <div className="mt-6">
                                                <h3 className="font-semibold mb-2">Task Execution Timeline</h3>

                                                <div className="space-y-3">
                                                    {timelineLoading[r.task_id] && (
                                                        <div className="text-sm text-muted-foreground">Loading timeline...</div>
                                                    )}

                                                    {!timelineLoading[r.task_id] &&
                                                        (!taskLifecycle[r.task_id] || taskLifecycle[r.task_id].length === 0) && (
                                                            <div className="text-sm text-muted-foreground">
                                                                No lifecycle events recorded yet
                                                            </div>
                                                        )}

                                                    {!timelineLoading[r.task_id] && taskLifecycle[r.task_id] && (
                                                        <div className="relative space-y-3">
                                                            <div className="absolute left-3 top-0 h-full w-px bg-gradient-to-b from-primary/40 via-border/60 to-transparent" />
                                                            {taskLifecycle[r.task_id].map((event, idx) => {
                                                                const eventTime = normalizeTimestamp(event.created_at);
                                                                const prevEvent = idx > 0 ? taskLifecycle[r.task_id][idx - 1] : null;
                                                                const prevTime = prevEvent
                                                                    ? normalizeTimestamp(prevEvent.created_at)
                                                                    : normalizeTimestamp(event.previous_event ?? null);
                                                                const gapMs = eventTime && prevTime ? eventTime.getTime() - prevTime.getTime() : null;
                                                                const currentStage =
                                                                    (event as TaskLifecycleEvent & { stage?: string }).stage ??
                                                                    formatLifecycleStage(getLifecycleStageKey(event));
                                                                const previousStage = prevEvent
                                                                    ? (prevEvent as TaskLifecycleEvent & { stage?: string }).stage ??
                                                                      formatLifecycleStage(getLifecycleStageKey(prevEvent))
                                                                    : null;
                                                                return (
                                                                    <div
                                                                        key={`${event.created_at}-${idx}`}
                                                                        className="group relative rounded-xl border border-border/70 bg-card/70 p-4 pl-10 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                                                                    >
                                                                        <div
                                                                            className={`absolute left-1.5 top-5 h-3.5 w-3.5 rounded-full ring-4 ring-background ${getStatusDotClass(event.status)}`}
                                                                        />
                                                                        <div className="flex flex-wrap items-start justify-between gap-4">
                                                                            <div className="min-w-[220px]">
                                                                                <div className="flex flex-wrap items-center gap-2">
                                                                                    <span className="text-sm font-semibold text-foreground">
                                                                                        {previousStage
                                                                                            ? `${previousStage} -> ${currentStage}`
                                                                                            : currentStage}
                                                                                    </span>
                                                                                    <span
                                                                                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${getStatusStyle(
                                                                                            event.status
                                                                                        )}`}
                                                                                    >
                                                                                        {event.status}
                                                                                    </span>
                                                                                </div>
                                                                                {event.message && (
                                                                                    <div className="mt-1 text-sm text-muted-foreground">
                                                                                        {event.message}
                                                                                    </div>
                                                                                )}
                                                                                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground/90">
                                                                                    {event.action && (
                                                                                        <span className="rounded-full border border-border/60 bg-muted/40 px-2 py-0.5">
                                                                                            Action: {event.action}
                                                                                        </span>
                                                                                    )}
                                                                                    {event.source && (
                                                                                        <span className="rounded-full border border-border/60 bg-muted/40 px-2 py-0.5">
                                                                                            Source: {event.source}
                                                                                        </span>
                                                                                    )}
                                                                                    {event.robot_name && (
                                                                                        <span className="rounded-full border border-border/60 bg-muted/40 px-2 py-0.5">
                                                                                            Robot: {event.robot_name}
                                                                                        </span>
                                                                                    )}
                                                                                    {event.pick_station && (
                                                                                        <span className="rounded-full border border-border/60 bg-muted/40 px-2 py-0.5">
                                                                                            Pick: {event.pick_station}
                                                                                        </span>
                                                                                    )}
                                                                                    {event.drop_station && (
                                                                                        <span className="rounded-full border border-border/60 bg-muted/40 px-2 py-0.5">
                                                                                            Drop: {event.drop_station}
                                                                                        </span>
                                                                                    )}
                                                                                </div>
                                                                            </div>

                                                                            <div className="text-right text-xs text-muted-foreground">
                                                                                <div className="font-mono text-sm text-foreground/90">
                                                                                    {formatTimeOnly(event.created_at)}
                                                                                </div>
                                                                                <div>{formatDateOnly(event.created_at)}</div>
                                                                                <div className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground/70">
                                                                                    {timeAgo(event.created_at)}
                                                                                </div>
                                                                                {gapMs !== null && (
                                                                                    <div className="mt-2 inline-flex rounded-full border border-border/60 bg-muted/40 px-2 py-0.5 text-[10px] font-semibold text-foreground/80">
                                                                                        Δ {formatDuration(gapMs)}
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </React.Fragment>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}
