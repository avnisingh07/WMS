import React from "react";
import type { OperationMode, ViewMode } from "../inventory.types";

type InventoryFiltersProps = {
    searchInput: string;
    setSearchInput: (value: string) => void;
    statusFilter: string;
    setStatusFilter: (value: string) => void;
    uniqueStatus: string[];
    dateRange: { start: string; end: string };
    setDateRange: (range: { start: string; end: string }) => void;
    pageSize: number;
    onPageSizeChange: (pageSize: number) => void;
    clearFilters: () => void;
    viewMode: ViewMode;
    setViewMode: (mode: ViewMode) => void;
    selectedCount: number;
    clearSelection: () => void;
    exportCSV: () => void;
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
    setVisibleColumns: (columns: {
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
    }) => void;
    operationMode: OperationMode;
};

export default function InventoryFilters({
    searchInput,
    setSearchInput,
    statusFilter,
    setStatusFilter,
    uniqueStatus,
    dateRange,
    setDateRange,
    pageSize,
    onPageSizeChange,
    clearFilters,
    viewMode,
    setViewMode,
    selectedCount,
    clearSelection,
    exportCSV,
    visibleColumns,
    setVisibleColumns,
    operationMode,
}: InventoryFiltersProps) {
    return (
        <div className="mb-4 rounded-lg border border-border bg-card p-3 shadow-sm sm:p-4">
            <div className="flex flex-wrap gap-3 mb-3">
                <div className="min-w-0 flex-1">
                    <div className="relative">
                        <input
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder={
                                operationMode === "production"
                                    ? "Search task, FMS task, pick/drop, robot id/name, message..."
                                    : "Search task, station, robot, message..."
                            }
                            className="w-full border border-border rounded-lg px-4 py-2 pr-10 text-sm transition-all focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                        {searchInput && (
                            <button
                                onClick={() => setSearchInput("")}
                                className="absolute right-3 top-2.5 text-muted-foreground/80 hover:text-muted-foreground"
                            >
                                ✕
                            </button>
                        )}
                    </div>
                </div>

                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring bg-card sm:w-auto"
                >
                    <option value="all">All Status</option>
                    {uniqueStatus.map((s) => (
                        <option key={s} value={s}>
                            {s}
                        </option>
                    ))}
                </select>

                <input
                    type="date"
                    value={dateRange.start}
                    onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                    className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring sm:w-auto"
                    placeholder="From"
                />
                <input
                    type="date"
                    value={dateRange.end}
                    onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                    className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring sm:w-auto"
                    placeholder="To"
                />

                <select
                    value={pageSize}
                    onChange={(e) => onPageSizeChange(Number(e.target.value))}
                    className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring bg-card sm:w-auto"
                >
                    <option value={25}>25 per page</option>
                    <option value={50}>50 per page</option>
                    <option value={100}>100 per page</option>
                    <option value={200}>200 per page</option>
                </select>

                <button
                    onClick={clearFilters}
                    className="rounded-lg border border-border bg-muted/40 px-4 py-2 text-sm font-medium text-foreground/90 transition-all hover:bg-muted"
                >
                    Clear Filters
                </button>
            </div>

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-muted-foreground font-medium">View:</span>
                    <div className="flex border border-border rounded-lg overflow-hidden">
                        <button
                            onClick={() => setViewMode("table")}
                            className={`px-4 py-2 text-sm font-medium transition-all ${
                                viewMode === "table"
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-card hover:bg-muted/30 text-foreground/90"
                            }`}
                        >
                            Table
                        </button>
                        <button
                            onClick={() => setViewMode("cards")}
                            className={`px-4 py-2 text-sm font-medium border-x border-border transition-all ${
                                viewMode === "cards"
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-card hover:bg-muted/30 text-foreground/90"
                            }`}
                        >
                            Cards
                        </button>
                        <button
                            onClick={() => setViewMode("timeline")}
                            className={`px-4 py-2 text-sm font-medium transition-all ${
                                viewMode === "timeline"
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-card hover:bg-muted/30 text-foreground/90"
                            }`}
                        >
                            Timeline
                        </button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {selectedCount > 0 && (
                        <button
                            onClick={clearSelection}
                            className="px-3 py-2 text-sm text-muted-foreground hover:text-foreground font-medium"
                        >
                            Clear Selection ({selectedCount})
                        </button>
                    )}
                    <button
                        onClick={exportCSV}
                        className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary/90"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                        </svg>
                        Export {selectedCount > 0 ? `Selected (${selectedCount})` : "All"}
                    </button>
                </div>
            </div>

            {viewMode === "table" && (
                <div className="mt-3 pt-3 border-t border-border">
                    <details className="text-sm">
                        <summary className="cursor-pointer text-muted-foreground hover:text-foreground font-medium">
                            Column Visibility
                        </summary>
                        <div className="flex gap-4 mt-3 flex-wrap">
                            {(operationMode === "production"
                                ? [
                                      "task_id",
                                      "fms_task_id",
                                      "pick_station",
                                      "drop_station",
                                      "robotId",
                                      "robotName",
                                      "status",
                                      "message",
                                      "created_at",
                                  ]
                                : ["task_id", "station", "robotName", "status", "message", "created_at"]
                            ).map((col) => (
                                <label key={col} className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={visibleColumns[col as keyof typeof visibleColumns]}
                                        onChange={(e) => setVisibleColumns({ ...visibleColumns, [col]: e.target.checked })}
                                        className="rounded border-border text-primary"
                                    />
                                    <span className="capitalize text-foreground/90">
                                        {col
                                            .replace(/_/g, " ")
                                            .replace("robotId", "robot id")
                                            .replace("robotName", "robot name")}
                                    </span>
                                </label>
                            ))}
                        </div>
                    </details>
                </div>
            )}
        </div>
    );
}
