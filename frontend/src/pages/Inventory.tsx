import React, { useEffect, useMemo, useState, useCallback } from "react";
import { fetchTestInventory } from "../modules/test/api/test.api";
import { fetchProductionInventory, saveProductionTaskResponse } from "../modules/production/api/production.api";
import { cancelFmsTask } from "@/lib/fmsCancel";
import InventoryCardView from "./inventory/components/InventoryCardView";
import InventoryTimelineView from "./inventory/components/InventoryTimelineView";
import InventoryTable from "./inventory/components/InventoryTable";
import InventoryHeader from "./inventory/components/InventoryHeader";
import InventoryFilters from "./inventory/components/InventoryFilters";
import useInventoryLifecycle from "../hooks/useInventoryLifecycle";
import type {
    InventoryRow,
    OperationMode,
    SortDirection,
    SortField,
    ViewMode,
    InventoryStats,
} from "./inventory/inventory.types";
import { applyRobotNameOverride, DEFAULT_CANCEL_ROBOT_ID, isTerminalTaskStatus, normalizeTimestamp } from "./inventory/inventory.utils";

type InventoryProps = {
    defaultMode?: OperationMode;
    lockedMode?: boolean;
};

export default function Inventory({ defaultMode = "test", lockedMode = false }: InventoryProps) {
    const [testRows, setTestRows] = useState<InventoryRow[]>([]);
    const [productionRows, setProductionRows] = useState<InventoryRow[]>([]);
    const [testLoading, setTestLoading] = useState(true);
    const [productionLoading, setProductionLoading] = useState(false);
    const [testError, setTestError] = useState<string | null>(null);
    const [productionError, setProductionError] = useState<string | null>(null);
    const [testPage, setTestPage] = useState(1);
    const [productionPage, setProductionPage] = useState(1);
    const [testPageSize, setTestPageSize] = useState(25);
    const [productionPageSize, setProductionPageSize] = useState(25);
    const [testTotal, setTestTotal] = useState(0);
    const [productionTotal, setProductionTotal] = useState(0);
    const [search, setSearch] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [dateRange, setDateRange] = useState<{ start: string; end: string }>({ start: "", end: "" });
    const [sortField, setSortField] = useState<SortField>("created_at");
    const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
    const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set());
    const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
    const [viewMode, setViewMode] = useState<ViewMode>("table");
    const [autoRefresh, setAutoRefresh] = useState(false);
    const [visibleColumns, setVisibleColumns] = useState({
        task_id: true,
        fms_task_id: true,
        station: true,
        pick_station: true,
        drop_station: true,
        robotId: true,
        robotName: true,
        status: true,
        message: true,
        created_at: true,
    });
    const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
    const [cancelingTaskId, setCancelingTaskId] = useState<string | null>(null);
    const [operationMode, setOperationMode] = useState<OperationMode>(defaultMode);

    const { taskLifecycle, timelineLoading, fetchTaskLifecycle } = useInventoryLifecycle();

    const rows = operationMode === "production" ? productionRows : testRows;
    const loading = operationMode === "production" ? productionLoading : testLoading;
    const error = operationMode === "production" ? productionError : testError;
    const page = operationMode === "production" ? productionPage : testPage;
    const pageSize = operationMode === "production" ? productionPageSize : testPageSize;
    const total = operationMode === "production" ? productionTotal : testTotal;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const productionColumnNames = [
        "id",
        "task_id",
        "fms_task_id",
        "pick_station",
        "drop_station",
        "robot_id",
        "robot_name",
        "status",
        "message",
        "created_at",
    ];
    const getStationLabel = (row: InventoryRow) =>
        operationMode === "production"
            ? `${row.pick_station ?? "UNKNOWN"} -> ${row.drop_station ?? "UNKNOWN"}`
            : row.station ?? "UNKNOWN";
    const visibleColumnCount =
        (operationMode === "production"
            ? [
                  visibleColumns.task_id,
                  visibleColumns.fms_task_id,
                  visibleColumns.pick_station,
                  visibleColumns.drop_station,
                  visibleColumns.robotId,
                  visibleColumns.robotName,
                  visibleColumns.status,
                  visibleColumns.message,
                  visibleColumns.created_at,
              ]
            : [
                  visibleColumns.task_id,
                  visibleColumns.station,
                  visibleColumns.robotName,
                  visibleColumns.status,
                  visibleColumns.message,
                  visibleColumns.created_at,
              ]
        ).filter(Boolean).length;

    useEffect(() => {
        const timer = setTimeout(() => {
            setSearch(searchInput);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const loadTestPage = useCallback(async (pageNumber: number, limit: number, silent = false) => {
        if (!silent) {
            setTestLoading(true);
        }
        setTestError(null);

        try {
            const { rows: fetched, total: t } = await fetchTestInventory(pageNumber, limit);
            setTestRows((fetched as InventoryRow[]).map(applyRobotNameOverride));
            setTestTotal(t as number);
            setTestPage(pageNumber);
            setTestPageSize(limit);
        } catch (e: any) {
            setTestError(e.message || "Failed to load test inventory");
            showToast(e.message || "Failed to load test inventory", "error");
        } finally {
            if (!silent) {
                setTestLoading(false);
            }
        }
    }, []);

    const loadProductionPage = useCallback(async (pageNumber: number, limit: number, silent = false) => {
        if (!silent) {
            setProductionLoading(true);
        }
        setProductionError(null);

        try {
            const { rows: fetched, total: t } = await fetchProductionInventory(pageNumber, limit);
            setProductionRows((fetched as InventoryRow[]).map(applyRobotNameOverride));
            setProductionTotal(t as number);
            setProductionPage(pageNumber);
            setProductionPageSize(limit);
        } catch (e: any) {
            setProductionError(e.message || "Failed to load production inventory");
            showToast(e.message || "Failed to load production inventory", "error");
        } finally {
            if (!silent) {
                setProductionLoading(false);
            }
        }
    }, []);

    const loadActivePage = useCallback(
        async (mode: OperationMode, pageNumber: number, limit: number, silent = false) => {
            if (mode === "production") {
                await loadProductionPage(pageNumber, limit, silent);
                return;
            }
            await loadTestPage(pageNumber, limit, silent);
        },
        [loadProductionPage, loadTestPage]
    );

    useEffect(() => {
        const currentPage = operationMode === "production" ? productionPage : testPage;
        const currentPageSize = operationMode === "production" ? productionPageSize : testPageSize;
        loadActivePage(operationMode, currentPage, currentPageSize);
        setSelectedRows(new Set());
        setExpandedRows(new Set());
    }, [operationMode, loadActivePage, productionPage, productionPageSize, testPage, testPageSize]);

    useEffect(() => {
        if (!autoRefresh) return;
        const interval = setInterval(() => {
            loadActivePage(operationMode, page, pageSize, true);
        }, 5000);
        return () => clearInterval(interval);
    }, [autoRefresh, operationMode, page, pageSize, loadActivePage]);

    const showToast = (message: string, type: "success" | "error") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    const uniqueStatus = useMemo(() => {
        const status = new Set(rows.map((r) => r.status));
        return Array.from(status).sort();
    }, [rows]);

    const processedRows = useMemo(() => {
        let filtered = rows;

        if (search) {
            const s = search.toLowerCase();
            filtered = filtered.filter((r) =>
                r.task_id.toLowerCase().includes(s) ||
                (r.fms_task_id && r.fms_task_id.toLowerCase().includes(s)) ||
                getStationLabel(r).toLowerCase().includes(s) ||
                (r.robotId && r.robotId.toLowerCase().includes(s)) ||
                r.robotName.toLowerCase().includes(s) ||
                (r.message && r.message.toLowerCase().includes(s))
            );
        }

        if (statusFilter !== "all") {
            filtered = filtered.filter((r) => r.status === statusFilter);
        }

        const startDate = dateRange.start ? new Date(`${dateRange.start}T00:00:00`) : null;
        const endDate = dateRange.end ? new Date(`${dateRange.end}T23:59:59.999`) : null;
        if (startDate || endDate) {
            filtered = filtered.filter((r) => {
                const created = normalizeTimestamp(r.created_at);
                if (!created) return false;
                if (startDate && created < startDate) return false;
                if (endDate && created > endDate) return false;
                return true;
            });
        }

        if (sortField) {
            filtered = [...filtered].sort((a, b) => {
                const aVal = a[sortField];
                const bVal = b[sortField];

                if (aVal === undefined || aVal === null) return 1;
                if (bVal === undefined || bVal === null) return -1;

                let comparison = 0;
                if (sortField === "created_at") {
                    const aTime = normalizeTimestamp(aVal as string)?.getTime() ?? 0;
                    const bTime = normalizeTimestamp(bVal as string)?.getTime() ?? 0;
                    comparison = aTime - bTime;
                } else if (typeof aVal === "string" && typeof bVal === "string") {
                    comparison = aVal.localeCompare(bVal);
                } else if (typeof aVal === "number" && typeof bVal === "number") {
                    comparison = aVal - bVal;
                } else {
                    comparison = String(aVal).localeCompare(String(bVal));
                }

                return sortDirection === "asc" ? comparison : -comparison;
            });
        }

        return filtered;
    }, [rows, search, statusFilter, dateRange, sortField, sortDirection]);

    const stats: InventoryStats = useMemo(() => {
        const statusCounts = rows.reduce((acc, r) => {
            acc[r.status] = (acc[r.status] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);

        return {
            total: total,
            filtered: processedRows.length,
            statusCounts,
            uniqueRobots: new Set(rows.map((r) => r.robotId ?? r.robotName)).size,
            uniqueStations: new Set(rows.map((r) => getStationLabel(r))).size,
            uniquePickStations: new Set(rows.map((r) => r.pick_station ?? "UNKNOWN")).size,
            uniqueDropStations: new Set(rows.map((r) => r.drop_station ?? "UNKNOWN")).size,
        };
    }, [rows, processedRows, total, operationMode]);

    const handleSort = (field: SortField) => {
        if (sortField === field) {
            setSortDirection(sortDirection === "asc" ? "desc" : "asc");
        } else {
            setSortField(field);
            setSortDirection("asc");
        }
    };

    const toggleRowExpansion = (id: number, taskId: string) => {
        const newExpanded = new Set(expandedRows);

        if (newExpanded.has(id)) {
            newExpanded.delete(id);
        } else {
            newExpanded.add(id);

            if (!(taskId in taskLifecycle)) {
                fetchTaskLifecycle(taskId);
            }
        }

        setExpandedRows(newExpanded);
    };

    const toggleRowSelection = (id: number) => {
        const newSelected = new Set(selectedRows);
        if (newSelected.has(id)) {
            newSelected.delete(id);
        } else {
            newSelected.add(id);
        }
        setSelectedRows(newSelected);
    };

    const selectAll = () => {
        if (selectedRows.size === processedRows.length) {
            setSelectedRows(new Set());
        } else {
            setSelectedRows(new Set(processedRows.map((r) => r.id)));
        }
    };

    const exportCSV = () => {
        const selectedData = selectedRows.size > 0 ? processedRows.filter((r) => selectedRows.has(r.id)) : processedRows;

        const csv = [
            (operationMode === "production"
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
                : ["task_id", "station", "robotName", "status", "message", "created_at"]).join(","),
            ...selectedData.map((r) =>
                (operationMode === "production"
                    ? [
                          r.task_id,
                          r.fms_task_id ?? "",
                          r.pick_station ?? "",
                          r.drop_station ?? "",
                          r.robotId ?? "",
                          r.robotName,
                          r.status,
                          (r.message ?? "").replace(/\n/g, " "),
                          r.created_at,
                      ]
                    : [r.task_id, r.station ?? "", r.robotName, r.status, (r.message ?? "").replace(/\n/g, " "), r.created_at]
                )
                    .map((c) => `"${String(c).replace(/"/g, '""')}"`)
                    .join(",")
            ),
        ].join("\n");

        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `inventory-${selectedRows.size > 0 ? "selected" : "filtered"}-${new Date().toISOString().split("T")[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(`Exported ${selectedData.length} rows to CSV`, "success");
    };

    const highlightText = (text: string) => {
        if (!search) return text;
        const parts = text.split(new RegExp(`(${search})`, "gi"));
        return parts.map((part, i) =>
            part.toLowerCase() === search.toLowerCase() ? (
                <mark key={i} className="rounded bg-warning/30 px-1 text-foreground">
                    {part}
                </mark>
            ) : (
                part
            )
        );
    };

    const clearFilters = () => {
        setSearchInput("");
        setSearch("");
        setStatusFilter("all");
        setDateRange({ start: "", end: "" });
        setSortField("created_at");
        setSortDirection("desc");
        showToast("Filters cleared", "success");
    };

    const canCancelTask = (row: InventoryRow) =>
        operationMode === "production" && Boolean(row.fms_task_id && row.fms_task_id.trim().length > 0) && !isTerminalTaskStatus(row.status);

    const handleCancelTask = async (row: InventoryRow) => {
        if (operationMode !== "production") return;

        const fmsTaskId = row.fms_task_id?.trim();
        if (!fmsTaskId) {
            showToast("FMS task ID not found for this row", "error");
            return;
        }

        try {
            setCancelingTaskId(fmsTaskId);

            const robotId = row.robotId && row.robotId.trim().length > 0 ? row.robotId.trim() : DEFAULT_CANCEL_ROBOT_ID;

            const response = await cancelFmsTask({ fmsTaskId, robotId });
            const message = response?.message || `Cancel request sent for FMS task ${fmsTaskId}`;

            const station = `${row.pick_station ?? "UNKNOWN"} -> ${row.drop_station ?? "UNKNOWN"}`;
            await saveProductionTaskResponse({
                task_id: row.task_id,
                station,
                robotName: row.robotName || "UNKNOWN",
                robotId,
                status: "CANCELLED",
                message,
            });

            await loadProductionPage(productionPage, productionPageSize, true);
            showToast("Task cancelled and DB updated", "success");
        } catch (e: any) {
            showToast(e?.message || `Failed to cancel FMS task ${fmsTaskId}`, "error");
        } finally {
            setCancelingTaskId(null);
        }
    };

    const LoadingSkeleton = () => (
        <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
                <div key={i} className="h-16 bg-muted animate-pulse rounded-lg"></div>
            ))}
        </div>
    );

    return (
        <div className="min-h-full bg-muted/30">
            <div className="mx-auto max-w-[1600px] p-3 sm:p-4 lg:p-6">
                {toast && (
                    <div
                        className={`fixed left-1/2 top-4 z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-lg border px-4 py-3 text-center font-medium text-white shadow-lg sm:left-auto sm:right-4 sm:w-auto sm:max-w-none sm:translate-x-0 sm:px-6 ${
                            toast.type === "success" ? "border-green-700 bg-green-600" : "border-red-700 bg-red-600"
                        }`}
                    >
                        {toast.message}
                    </div>
                )}

                <InventoryHeader
                    operationMode={operationMode}
                    lockedMode={lockedMode}
                    setOperationMode={setOperationMode}
                    onRefresh={() => loadActivePage(operationMode, page, pageSize)}
                    autoRefresh={autoRefresh}
                    setAutoRefresh={setAutoRefresh}
                    stats={stats}
                    selectedCount={selectedRows.size}
                />

                <InventoryFilters
                    searchInput={searchInput}
                    setSearchInput={setSearchInput}
                    statusFilter={statusFilter}
                    setStatusFilter={setStatusFilter}
                    uniqueStatus={uniqueStatus}
                    dateRange={dateRange}
                    setDateRange={setDateRange}
                    pageSize={pageSize}
                    onPageSizeChange={(size) => loadActivePage(operationMode, 1, size)}
                    clearFilters={clearFilters}
                    viewMode={viewMode}
                    setViewMode={setViewMode}
                    selectedCount={selectedRows.size}
                    clearSelection={() => setSelectedRows(new Set())}
                    exportCSV={exportCSV}
                    visibleColumns={visibleColumns}
                    setVisibleColumns={setVisibleColumns}
                    operationMode={operationMode}
                />

                {operationMode === "production" && rows.length > 0 && (
                    <div className="mb-4 rounded-lg border border-border bg-card px-4 py-3 shadow-sm">
                        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Column Names</div>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {productionColumnNames.map((col) => (
                                <span
                                    key={col}
                                    className="rounded border border-border bg-muted/40 px-2 py-1 font-mono text-xs text-foreground/90"
                                >
                                    {col}
                                </span>
                            ))}
                        </div>
                    </div>
                )}

                {loading && <LoadingSkeleton />}

                {error && (
                    <div className="rounded-lg border-2 border-destructive/30 bg-destructive/10 px-6 py-4 text-destructive shadow-sm">
                        <div className="flex items-start gap-3">
                            <svg className="mt-0.5 h-6 w-6 shrink-0 text-destructive" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <div>
                                <strong className="font-semibold">Error</strong>
                                <p className="mt-1">{error}</p>
                            </div>
                        </div>
                    </div>
                )}

                {!loading && !error && processedRows.length === 0 && (
                    <div className="text-center py-16 bg-card rounded-lg border-2 border-dashed border-border">
                        <svg className="w-16 h-16 mx-auto text-muted-foreground/80 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                        </svg>
                        <h3 className="text-xl font-semibold text-foreground mb-2">No tasks found</h3>
                        <p className="text-muted-foreground mb-4">Try adjusting your filters or search terms</p>
                        <button
                            onClick={clearFilters}
                            className="rounded-lg bg-primary px-6 py-2 font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary/90"
                        >
                            Reset Filters
                        </button>
                    </div>
                )}

                {!loading && !error && processedRows.length > 0 && (
                    <>
                        {viewMode === "table" && (
                            <InventoryTable
                                rows={processedRows}
                                operationMode={operationMode}
                                visibleColumns={visibleColumns}
                                sortField={sortField}
                                sortDirection={sortDirection}
                                handleSort={handleSort}
                                selectedRows={selectedRows}
                                selectAll={selectAll}
                                toggleRowSelection={toggleRowSelection}
                                toggleRowExpansion={toggleRowExpansion}
                                expandedRows={expandedRows}
                                visibleColumnCount={visibleColumnCount}
                                taskLifecycle={taskLifecycle}
                                timelineLoading={timelineLoading}
                                highlightText={highlightText}
                                handleCancelTask={handleCancelTask}
                                canCancelTask={canCancelTask}
                                cancelingTaskId={cancelingTaskId}
                            />
                        )}

                        {viewMode === "cards" && (
                            <InventoryCardView
                                rows={processedRows}
                                selectedRows={selectedRows}
                                toggleRowSelection={toggleRowSelection}
                                highlightText={highlightText}
                                operationMode={operationMode}
                            />
                        )}
                        {viewMode === "timeline" && (
                            <InventoryTimelineView
                                rows={processedRows}
                                operationMode={operationMode}
                                taskLifecycle={taskLifecycle}
                                timelineLoading={timelineLoading}
                                onFetchLifecycle={fetchTaskLifecycle}
                            />
                        )}

                        <div className="mt-6 flex flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
                            <div className="text-sm text-muted-foreground">
                                Showing <strong className="text-foreground">{processedRows.length}</strong> of {" "}
                                <strong className="text-foreground">{total}</strong> items
                                {selectedRows.size > 0 && (
                                    <span className="ml-2">
                                        • <strong className="text-primary">{selectedRows.size}</strong> selected
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    onClick={() => loadActivePage(operationMode, 1, pageSize)}
                                    disabled={page === 1}
                                    className="px-3 py-2 bg-card text-foreground/90 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-muted/30 transition-all text-sm font-medium border border-border"
                                >
                                    First
                                </button>
                                <button
                                    onClick={() => loadActivePage(operationMode, Math.max(1, page - 1), pageSize)}
                                    disabled={page === 1}
                                    className="px-3 py-2 bg-card text-foreground/90 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-muted/30 transition-all text-sm font-medium border border-border"
                                >
                                    ← Previous
                                </button>
                                <div className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
                                    Page {page} of {totalPages}
                                </div>
                                <button
                                    onClick={() => loadActivePage(operationMode, Math.min(totalPages, page + 1), pageSize)}
                                    disabled={page === totalPages}
                                    className="px-3 py-2 bg-card text-foreground/90 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-muted/30 transition-all text-sm font-medium border border-border"
                                >
                                    Next →
                                </button>
                                <button
                                    onClick={() => loadActivePage(operationMode, totalPages, pageSize)}
                                    disabled={page === totalPages}
                                    className="px-3 py-2 bg-card text-foreground/90 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-muted/30 transition-all text-sm font-medium border border-border"
                                >
                                    Last
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
