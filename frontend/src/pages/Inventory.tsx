import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "../components/ui/table";
import { fetchTestInventory } from "../modules/test/api/test.api";
import { fetchProductionInventory, saveProductionTaskResponse } from "../modules/production/api/production.api";
import { cancelFmsTask } from "@/lib/fmsCancel";
/**
 * API base URL for backend.
 * Uses Vite environment variable if defined.
 */
const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://10.74.77.26:8000";
const DEFAULT_CANCEL_ROBOT_ID = "2";
type InventoryRow = {
    id: number;
    task_id: string;
    fms_task_id?: string | null;
    station?: string;
    pick_station?: string;
    drop_station?: string;
    robotId?: string | null;
    robotName: string;
    status: string;
    message?: string;
    created_at: string;
};

const ROBOT_NAME_OVERRIDES: Record<string, string> = {
    "2": "stacker",
    "1222": "turtlebot",
};

const applyRobotNameOverride = (row: InventoryRow): InventoryRow => {
    const robotId = row.robotId ? String(row.robotId).trim() : "";
    const override = robotId ? ROBOT_NAME_OVERRIDES[robotId] : undefined;

    if (!override || row.robotName === override) {
        return row;
    }

    return { ...row, robotName: override };
};

const normalizeTimestamp = (value?: string | null): Date | null => {
    if (!value) return null;
    const raw = String(value).trim();
    if (!raw) return null;
    const hasTimezone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(raw);
    let iso = raw;
    if (!hasTimezone) {
        iso = raw.replace(" ", "T");
        iso = iso.endsWith("Z") ? iso : `${iso}Z`;
    }
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) return parsed;
    const fallback = new Date(raw);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
};

const formatDateOnly = (value?: string | null) => {
    const date = normalizeTimestamp(value);
    if (!date) return "—";
    return date.toLocaleDateString(undefined, {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const formatTimeOnly = (value?: string | null) => {
    const date = normalizeTimestamp(value);
    if (!date) return "—";
    return date.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
    });
};

const formatDateTime = (value?: string | null) => {
    const date = normalizeTimestamp(value);
    if (!date) return "—";
    return date.toLocaleString(undefined, {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        year: "numeric",
    });
};

const timeAgo = (value?: string | null) => {
    const date = normalizeTimestamp(value);
    if (!date) return "—";
    const delta = Date.now() - date.getTime();
    if (delta < 60_000) return `${Math.max(1, Math.floor(delta / 1000))}s ago`;
    if (delta < 3_600_000) return `${Math.floor(delta / 60_000)}m ago`;
    if (delta < 86_400_000) return `${Math.floor(delta / 3_600_000)}h ago`;
    return `${Math.floor(delta / 86_400_000)}d ago`;
};

const formatDuration = (ms?: number | null) => {
    if (!ms && ms !== 0) return "—";
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
    if (ms < 3_600_000) return `${Math.floor(ms / 60_000)}m ${Math.floor((ms % 60_000) / 1000)}s`;
    return `${Math.floor(ms / 3_600_000)}h ${Math.floor((ms % 3_600_000) / 60_000)}m`;
};

const getDateKey = (value?: string | null) => {
    const date = normalizeTimestamp(value);
    if (!date) return "unknown";
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
};

const getLifecycleStageKey = (event: TaskLifecycleEvent) => {
    const raw = (event.status || event.action || "").toUpperCase().trim();
    return raw || "UPDATE";
};

const formatLifecycleStage = (key: string) => {
    const normalized = key.toUpperCase();
    const known: Array<[RegExp, string]> = [
        [/CREATED/, "Created"],
        [/ACCEPTED/, "Accepted"],
        [/ASSIGNED/, "Assigned"],
        [/STARTED|IN_PROGRESS|ACTIVE/, "In Progress"],
        [/COMPLETED|SUCCEEDED/, "Completed"],
        [/FAILED|ERROR|ABORTED/, "Failed"],
        [/CANCELLED|CANCELED/, "Cancelled"],
        [/PENDING/, "Pending"],
    ];
    for (const [pattern, label] of known) {
        if (pattern.test(normalized)) return label;
    }
    return normalized
        .toLowerCase()
        .replace(/_/g, " ")
        .replace(/\b\w/g, (m) => m.toUpperCase());
};

const isImportantLifecycleMessage = (message?: string) =>
    Boolean(message && /(fail|error|abort|cancel|timeout)/i.test(message));

const condenseLifecycle = (events: TaskLifecycleEvent[]) => {
    const condensed: Array<TaskLifecycleEvent & { stage: string }> = [];
    let lastKey: string | null = null;

    for (const event of events) {
        const key = getLifecycleStageKey(event);
        const stage = formatLifecycleStage(key);

        if (key !== lastKey) {
            condensed.push({ ...event, stage });
            lastKey = key;
            continue;
        }

        const last = condensed[condensed.length - 1];
        if (isImportantLifecycleMessage(event.message) && !isImportantLifecycleMessage(last?.message)) {
            condensed[condensed.length - 1] = { ...event, stage };
        }
    }

    return condensed;
};

/**
 * Lifecycle event returned from backend
 * Source: wms_action_logs table
 */
type TaskLifecycleEvent = {
  action: string;
  status: string;
  source: string;
  message?: string;
  robot_name?: string;
  pick_station?: string;
  drop_station?: string;
  created_at: string;
  previous_event?: string | null;
};

type SortField = keyof InventoryRow | null;
type SortDirection = "asc" | "desc";
type ViewMode = "table" | "cards" | "timeline";
// NEW: Defines which backend dataset we are viewing
type OperationMode = "test" | "production";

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
    /**
     * Stores lifecycle timeline per task
     * key = task_id
     */
    const [taskLifecycle, setTaskLifecycle] = useState<
    Record<string, TaskLifecycleEvent[]>
    >({});
    const [timelineLoading, setTimelineLoading] = useState<Record<string, boolean>>({});
    const [cancelingTaskId, setCancelingTaskId] = useState<string | null>(null);
    // NEW: Controls whether we read from wms_tasks (test)
    // or wms_production_tasks (production)
    const [operationMode, setOperationMode] = useState<OperationMode>(defaultMode);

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
            : (row.station ?? "UNKNOWN");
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
    

    /**
     * Fetch lifecycle timeline for a task
     *
     * Backend endpoint:
     * GET /api/production/tasks/:task_id/timeline
     *
     * Data source:
     * wms_action_logs
     */
    /**
 * Fetch lifecycle timeline for a task.
 * Backend source: wms_action_logs
 */
const fetchTaskLifecycle = async (taskId: string) => {
  try {

    setTimelineLoading(prev => ({
      ...prev,
      [taskId]: true
    }));

    const res = await fetch(
      `${API_BASE}/api/production/tasks/${taskId}/timeline`
    );

    if (!res.ok) {
      throw new Error("Lifecycle fetch failed");
    }

    const json = await res.json();

    const events = (json?.data ?? []).sort(
      (a: TaskLifecycleEvent, b: TaskLifecycleEvent) =>
        (normalizeTimestamp(a.created_at)?.getTime() ?? 0) -
        (normalizeTimestamp(b.created_at)?.getTime() ?? 0)
    );
    const condensed = condenseLifecycle(events);

    setTaskLifecycle(prev => ({
      ...prev,
      [taskId]: condensed
    }));

  } catch (err) {
    console.error("Lifecycle fetch failed:", taskId, err);
  } finally {
    setTimelineLoading(prev => ({
      ...prev,
      [taskId]: false
    }));
  }
};

    // Debounced search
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

    // Auto-refresh
    useEffect(() => {
        if (!autoRefresh) return;
        const interval = setInterval(() => {
            loadActivePage(operationMode, page, pageSize, true);
        }, 5000);
        return () => clearInterval(interval);
    }, [autoRefresh, operationMode, page, pageSize, loadActivePage]);

    // Toast notification
    const showToast = (message: string, type: "success" | "error") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    // Unique statuses and stations for filters
    const uniqueStatus = useMemo(() => {
        const status = new Set(rows.map(r => r.status));
        return Array.from(status).sort();
    }, [rows]);

    const uniqueStations = useMemo(() => {
        const stations = new Set(rows.map((r) => getStationLabel(r)));
        return Array.from(stations).sort();
    }, [rows, operationMode]);

    // Filtered and sorted rows
    const processedRows = useMemo(() => {
        let filtered = rows;

        // Search filter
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

        // Status filter
        if (statusFilter !== "all") {
            filtered = filtered.filter(r => r.status === statusFilter);
        }

        // Date range filter (local day boundaries)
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

        // Sorting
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

    // Stats
    const stats = useMemo(() => {
        const statusCounts = rows.reduce((acc, r) => {
            acc[r.status] = (acc[r.status] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);

        return {
            total: total,  // Total records in database, not just current page
            filtered: processedRows.length,
            statusCounts,
            uniqueRobots: new Set(rows.map(r => r.robotId ?? r.robotName)).size,
            uniqueStations: new Set(rows.map(r => getStationLabel(r))).size,
            uniquePickStations: new Set(rows.map(r => r.pick_station ?? "UNKNOWN")).size,
            uniqueDropStations: new Set(rows.map(r => r.drop_station ?? "UNKNOWN")).size,
        };
    }, [rows, processedRows, total, operationMode]);

    // Sorting handler
    const handleSort = (field: SortField) => {
        if (sortField === field) {
            setSortDirection(sortDirection === "asc" ? "desc" : "asc");
        } else {
            setSortField(field);
            setSortDirection("asc");
        }
    };

    /**
     * Expand / collapse table row
     *
     * When expanding, fetch lifecycle events
     */
    const toggleRowExpansion = (id: number, taskId: string) => {
    const newExpanded = new Set(expandedRows);

    if (newExpanded.has(id)) {
        newExpanded.delete(id);
    } else {
        newExpanded.add(id);

        // fetch lifecycle when opening row
        if (!(taskId in taskLifecycle)){
        fetchTaskLifecycle(taskId);
        }
    }

    setExpandedRows(newExpanded);
    };

    // Row selection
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
            setSelectedRows(new Set(processedRows.map(r => r.id)));
        }
    };

    // CSV Export
    const exportCSV = () => {
        const selectedData = selectedRows.size > 0 
            ? processedRows.filter(r => selectedRows.has(r.id))
            : processedRows;

        const csv = [
            (operationMode === "production"
                ? ["task_id", "fms_task_id", "pick_station", "drop_station", "robotId", "robotName", "status", "message", "created_at"]
                : ["task_id", "station", "robotName", "status", "message", "created_at"]).join(","),
            ...selectedData.map((r) =>
                (operationMode === "production"
                    ? [r.task_id, r.fms_task_id ?? "", r.pick_station ?? "", r.drop_station ?? "", r.robotId ?? "", r.robotName, r.status, (r.message ?? "").replace(/\n/g, " "), r.created_at]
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
        a.download = `inventory-${selectedRows.size > 0 ? 'selected' : 'filtered'}-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(`Exported ${selectedData.length} rows to CSV`, "success");
    };

    // Status badge styling with subtle professional colors
    const getStatusStyle = (status: string) => {
        const styles: Record<string, string> = {
            CREATED: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300",
            ACCEPTED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
            COMPLETED: "border-primary/30 bg-primary/10 text-primary",
            FAILED: "border-destructive/40 bg-destructive/10 text-destructive",
            PENDING: "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300",
            IN_PROGRESS: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300",
            CANCELLED: "border-orange-500/35 bg-orange-500/10 text-orange-600 dark:text-orange-300",
        };
        return styles[status] || "bg-muted/30 text-foreground/90 border-border";
    };

    // Row background color based on status - subtle shades
    const getRowStyle = (status: string) => {
        const styles: Record<string, string> = {
            CREATED: "bg-sky-500/[0.06] hover:bg-sky-500/[0.12]",
            ACCEPTED: "bg-emerald-500/[0.06] hover:bg-emerald-500/[0.12]",
            COMPLETED: "bg-primary/[0.06] hover:bg-primary/[0.12]",
            FAILED: "bg-destructive/[0.06] hover:bg-destructive/[0.12]",
            PENDING: "bg-amber-500/[0.06] hover:bg-amber-500/[0.12]",
            IN_PROGRESS: "bg-violet-500/[0.06] hover:bg-violet-500/[0.12]",
            CANCELLED: "bg-orange-500/[0.06] hover:bg-orange-500/[0.12]",
        };
        return styles[status] || "bg-card hover:bg-muted/30";
    };

    // Highlight search terms
    const highlightText = (text: string) => {
        if (!search) return text;
        const parts = text.split(new RegExp(`(${search})`, 'gi'));
        return parts.map((part, i) => 
            part.toLowerCase() === search.toLowerCase() 
                ? <mark key={i} className="rounded bg-warning/30 px-1 text-foreground">{part}</mark>
                : part
        );
    };

    // Clear filters
    const clearFilters = () => {
        setSearchInput("");
        setSearch("");
        setStatusFilter("all");
        setDateRange({ start: "", end: "" });
        setSortField("created_at");
        setSortDirection("desc");
        showToast("Filters cleared", "success");
    };

    const isTerminalTaskStatus = (status?: string | null) => {
        const normalized = (status ?? "").toUpperCase().trim();
        return ["CANCELLED", "CANCELED", "COMPLETED", "FAILED", "ABORTED", "STOPPED"].includes(normalized);
    };

    const canCancelTask = (row: InventoryRow) =>
        operationMode === "production" &&
        Boolean(row.fms_task_id && row.fms_task_id.trim().length > 0) &&
        !isTerminalTaskStatus(row.status);

    const handleCancelTask = async (row: InventoryRow) => {
        if (operationMode !== "production") return;

        const fmsTaskId = row.fms_task_id?.trim();
        if (!fmsTaskId) {
            showToast("FMS task ID not found for this row", "error");
            return;
        }

        try {
            setCancelingTaskId(fmsTaskId);

            const robotId =
                row.robotId && row.robotId.trim().length > 0
                    ? row.robotId.trim()
                    : DEFAULT_CANCEL_ROBOT_ID;

            const response = await cancelFmsTask({ fmsTaskId, robotId });
            const message =
                response?.message ||
                `Cancel request sent for FMS task ${fmsTaskId}`;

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

    // Loading skeleton
    const LoadingSkeleton = () => (
        <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
                <div key={i} className="h-16 bg-muted animate-pulse rounded-lg"></div>
            ))}
        </div>
    );

    // Card view
    const CardView = () => (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {processedRows.map((r) => (
                <div key={r.id} className={`border rounded-lg p-4 transition-all duration-200 hover:shadow-lg ${selectedRows.has(r.id) ? 'ring-2 ring-primary/60 border-primary/60' : 'border-border'} ${getRowStyle(r.status)} shadow-sm bg-card`}>
                    <div className="flex items-start justify-between mb-3">
                        <input
                            type="checkbox"
                            checked={selectedRows.has(r.id)}
                            onChange={() => toggleRowSelection(r.id)}
                            className="mt-1 rounded border-border text-primary focus:ring-2 focus:ring-ring"
                        />
                        <span className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${getStatusStyle(r.status)}`}>
                            {r.status}
                        </span>
                    </div>
                    <div className="space-y-3 text-sm">
                        <div className="border-b border-border pb-2">
                            <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">Task ID</span>
                            <div className="mt-1 font-mono font-semibold text-foreground">{highlightText(r.task_id)}</div>
                        </div>
                        {operationMode === "production" ? (
                            <>
                                <div className="border-b border-border pb-2">
                                    <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">Pick Station</span>
                                    <div className="mt-1 font-medium text-foreground">{highlightText(r.pick_station ?? "UNKNOWN")}</div>
                                </div>
                                <div className="border-b border-border pb-2">
                                    <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">Drop Station</span>
                                    <div className="mt-1 font-medium text-foreground">{highlightText(r.drop_station ?? "UNKNOWN")}</div>
                                </div>
                            </>
                        ) : (
                            <div className="border-b border-border pb-2">
                                <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">Station</span>
                                <div className="mt-1 font-medium text-foreground">{highlightText(r.station ?? "UNKNOWN")}</div>
                            </div>
                        )}
                        <div className="border-b border-border pb-2">
                            <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">Robot</span>
                            <div className="mt-1">
                                <div className="font-medium text-foreground">{highlightText(r.robotName)}</div>
                            </div>
                        </div>
                        {r.message && (
                            <div className="border-b border-border pb-2">
                                <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">Message</span>
                                <p className="mt-1 text-foreground/90 line-clamp-2">{r.message}</p>
                            </div>
                        )}
                        <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
                            <span>{formatDateTime(r.created_at)}</span>
                            <span className="text-muted-foreground/60">•</span>
                            <span>{timeAgo(r.created_at)}</span>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );

    const getStatusDotClass = (status: string) => {
        const styles: Record<string, string> = {
            CREATED: "bg-sky-500",
            ACCEPTED: "bg-emerald-500",
            COMPLETED: "bg-primary",
            FAILED: "bg-destructive",
            PENDING: "bg-amber-500",
            IN_PROGRESS: "bg-violet-500",
            CANCELLED: "bg-orange-500",
        };
        return styles[status] || "bg-muted-foreground";
    };

    // Timeline view
    const TimelineView = () => {
        const grouped = processedRows.reduce((acc, r) => {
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
                            <div className="space-y-3">
                                {group.items.map((r) => {
                                    const createdAt = normalizeTimestamp(r.created_at);
                                    const isRecent = createdAt ? Date.now() - createdAt.getTime() < 30 * 60_000 : false;
                                    return (
                                        <div
                                            key={r.id}
                                            className={`group relative flex flex-col gap-2 rounded-xl border border-border/70 bg-card/80 p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${getRowStyle(r.status)}`}
                                        >
                                            <div
                                                className={`absolute -left-[15px] top-5 h-3.5 w-3.5 rounded-full ring-4 ring-background ${getStatusDotClass(r.status)} ${
                                                    isRecent ? "animate-pulse" : ""
                                                }`}
                                            />

                                            <div className="flex flex-wrap items-center justify-between gap-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="rounded-md border border-border bg-muted/60 px-2 py-1 font-mono text-xs text-foreground/90">
                                                        {formatTimeOnly(r.created_at)}
                                                    </div>
                                                    <div className="font-semibold text-foreground">
                                                        {r.task_id}
                                                    </div>
                                                    <span className="text-xs text-muted-foreground">
                                                        {timeAgo(r.created_at)}
                                                    </span>
                                                </div>
                                                <span className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${getStatusStyle(r.status)}`}>
                                                    {r.status}
                                                </span>
                                            </div>

                                            {operationMode === "production" ? (
                                                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                                                    <span className="font-medium text-foreground/90">Pick: {r.pick_station ?? "UNKNOWN"}</span>
                                                    <span className="text-muted-foreground/70">•</span>
                                                    <span className="font-medium text-foreground/90">Drop: {r.drop_station ?? "UNKNOWN"}</span>
                                                    <span className="text-muted-foreground/70">•</span>
                                                    <span>{r.robotName}</span>
                                                </div>
                                            ) : (
                                                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                                                    <span className="font-medium text-foreground/90">{r.station ?? "UNKNOWN"}</span>
                                                    <span className="text-muted-foreground/70">•</span>
                                                    <span>{r.robotName}</span>
                                                </div>
                                            )}

                                            {r.message && (
                                                <div className="rounded-md border border-border/60 bg-muted/40 px-3 py-2 text-xs text-foreground/80">
                                                    {r.message}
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
    };

    return (
        <div className="min-h-full bg-muted/30">
            <div className="mx-auto max-w-[1600px] p-3 sm:p-4 lg:p-6">
            {/* Toast Notification */}
            {toast && (
                <div className={`fixed left-1/2 top-4 z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-lg border px-4 py-3 text-center font-medium text-white shadow-lg sm:left-auto sm:right-4 sm:w-auto sm:max-w-none sm:translate-x-0 sm:px-6 ${toast.type === 'success' ? 'border-green-700 bg-green-600' : 'border-red-700 bg-red-600'}`}>
                    {toast.message}
                </div>
            )}

            {/* Header */}
            <div className="mb-6">
                <div className="mb-2 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold text-foreground">
                            Inventory Dashboard
                        </h1>
                        <p className="text-sm text-muted-foreground mt-2 flex items-center gap-2">
                            <span className="inline-block w-2 h-2 bg-green-500 rounded-full"></span>
                            Warehouse Management System - Real-time Task Tracking
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            onClick={() => loadActivePage(operationMode, page, pageSize)}
                            className="p-2 bg-card border-2 border-border text-foreground/90 rounded-lg hover:bg-muted/30 hover:border-border transition-all shadow-sm"
                            title="Refresh"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                        </button>
                        <label className="flex items-center gap-2 text-sm cursor-pointer px-3 py-2 bg-card rounded-lg border-2 border-border hover:border-border transition-all shadow-sm">
                            <input
                                type="checkbox"
                                checked={autoRefresh}
                                onChange={(e) => setAutoRefresh(e.target.checked)}
                                className="rounded border-border text-primary focus:ring-2 focus:ring-ring"
                            />
                            <span className="font-medium text-foreground/90">Auto-refresh (5s)</span>
                        </label>
                    </div>
                </div>

                {!lockedMode && (
                    <div className="mb-4 flex flex-wrap items-center gap-3">
                        <span className="text-sm font-semibold text-muted-foreground">
                            Mode:
                        </span>

                        <div className="flex border border-border rounded-lg overflow-hidden">
                            <button
                                onClick={() => setOperationMode("test")}
                                className={`px-4 py-2 text-sm font-medium transition-all ${
                                    operationMode === "test"
                                        ? "bg-primary text-primary-foreground"
                                        : "bg-card text-foreground/90 hover:bg-muted/30"
                                }`}
                            >
                                Test
                            </button>

                            <button
                                onClick={() => setOperationMode("production")}
                                className={`px-4 py-2 text-sm font-medium transition-all ${
                                    operationMode === "production"
                                        ? "bg-primary text-primary-foreground"
                                        : "bg-card text-foreground/90 hover:bg-muted/30"
                                }`}
                            >
                                Production
                            </button>
                        </div>
                    </div>
                )}

                {/* Stats Cards */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
                    <div className="bg-card border-2 border-border p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow">
                        <div className="text-xs text-muted-foreground uppercase font-semibold tracking-wide">Total Tasks</div>
                        <div className="text-3xl font-bold mt-1 text-foreground">{stats.total}</div>
                        <div className="text-xs text-muted-foreground/80 mt-1">All records</div>
                    </div>
                    <div className="bg-card border-2 border-border p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow">
                        <div className="text-xs text-primary uppercase font-semibold tracking-wide">Filtered</div>
                        <div className="text-3xl font-bold mt-1 text-primary">{stats.filtered}</div>
                        <div className="text-xs text-muted-foreground/80 mt-1">Current view</div>
                    </div>
                    <div className="bg-card border-2 border-border p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow">
                        <div className="text-xs text-indigo-600 uppercase font-semibold tracking-wide">Robots</div>
                        <div className="text-3xl font-bold mt-1 text-indigo-700">{stats.uniqueRobots}</div>
                        <div className="text-xs text-muted-foreground/80 mt-1">Active robots</div>
                    </div>
                    <div className="bg-card border-2 border-border p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow">
                        {operationMode === "production" ? (
                            <>
                                <div className="text-xs text-green-600 uppercase font-semibold tracking-wide">Pick / Drop</div>
                                <div className="mt-1 flex items-end gap-2">
                                    <div className="text-3xl font-bold text-green-700">{stats.uniquePickStations}</div>
                                    <div className="pb-1 text-lg text-muted-foreground">/</div>
                                    <div className="text-3xl font-bold text-green-700">{stats.uniqueDropStations}</div>
                                </div>
                                <div className="text-xs text-muted-foreground/80 mt-1">Unique stations</div>
                            </>
                        ) : (
                            <>
                                <div className="text-xs text-green-600 uppercase font-semibold tracking-wide">Stations</div>
                                <div className="text-3xl font-bold mt-1 text-green-700">{stats.uniqueStations}</div>
                                <div className="text-xs text-muted-foreground/80 mt-1">Work stations</div>
                            </>
                        )}
                    </div>
                    <div className="bg-card border-2 border-border p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow">
                        <div className="text-xs text-muted-foreground uppercase font-semibold tracking-wide">Selected</div>
                        <div className="text-3xl font-bold mt-1 text-foreground">{selectedRows.size}</div>
                        <div className="text-xs text-muted-foreground/80 mt-1">Items selected</div>
                    </div>
                </div>

                {/* Status Distribution */}
                {/* <div className="flex gap-2 mb-4 flex-wrap">
                    {Object.entries(stats.statusCounts).map(([status, count]) => (
                        <div key={status} className={`px-3 py-1.5 rounded-md text-sm font-medium border shadow-sm transition-all ${getStatusStyle(status)}`}>
                            {status}: <span className="font-semibold">{count}</span>
                        </div>
                    ))}
                </div> */}
            </div>

            {/* Filters and Controls */}
            <div className="mb-4 rounded-lg border border-border bg-card p-3 shadow-sm sm:p-4">
                <div className="flex flex-wrap gap-3 mb-3">
                    {/* Search */}
                    <div className="min-w-0 flex-1">
                        <div className="relative">
                            <input
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder={operationMode === "production" ? "Search task, FMS task, pick/drop, robot id/name, message..." : "Search task, station, robot, message..."}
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

                    {/* Status Filter */}
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring bg-card sm:w-auto"
                    >
                        <option value="all">All Status</option>
                        {uniqueStatus.map(s => (
                            <option key={s} value={s}>{s}</option>
                        ))}
                    </select>

                    {/* Date Range */}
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

                    {/* Page Size */}
                    <select
                        value={pageSize}
                        onChange={(e) => loadActivePage(operationMode, 1, Number(e.target.value))}
                        className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring bg-card sm:w-auto"
                    >
                        <option value={25}>25 per page</option>
                        <option value={50}>50 per page</option>
                        <option value={100}>100 per page</option>
                        <option value={200}>200 per page</option>
                    </select>

                    {/* Clear Filters */}
                    <button
                        onClick={clearFilters}
                        className="rounded-lg border border-border bg-muted/40 px-4 py-2 text-sm font-medium text-foreground/90 transition-all hover:bg-muted"
                    >
                        Clear Filters
                    </button>
                </div>

                {/* View Mode and Actions */}
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm text-muted-foreground font-medium">View:</span>
                        <div className="flex border border-border rounded-lg overflow-hidden">
                            <button
                                onClick={() => setViewMode("table")}
                                className={`px-4 py-2 text-sm font-medium transition-all ${viewMode === "table" ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted/30 text-foreground/90"}`}
                            >
                                Table
                            </button>
                            <button
                                onClick={() => setViewMode("cards")}
                                className={`px-4 py-2 text-sm font-medium border-x border-border transition-all ${viewMode === "cards" ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted/30 text-foreground/90"}`}
                            >
                                Cards
                            </button>
                            <button
                                onClick={() => setViewMode("timeline")}
                                className={`px-4 py-2 text-sm font-medium transition-all ${viewMode === "timeline" ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted/30 text-foreground/90"}`}
                            >
                                Timeline
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {selectedRows.size > 0 && (
                            <button
                                onClick={() => setSelectedRows(new Set())}
                                className="px-3 py-2 text-sm text-muted-foreground hover:text-foreground font-medium"
                            >
                                Clear Selection ({selectedRows.size})
                            </button>
                        )}
                        <button
                            onClick={exportCSV}
                            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary/90"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Export {selectedRows.size > 0 ? `Selected (${selectedRows.size})` : 'All'}
                        </button>
                    </div>
                </div>

                {/* Column Visibility (for table view) */}
                {viewMode === "table" && (
                    <div className="mt-3 pt-3 border-t border-border">
                        <details className="text-sm">
                            <summary className="cursor-pointer text-muted-foreground hover:text-foreground font-medium">Column Visibility</summary>
                            <div className="flex gap-4 mt-3 flex-wrap">
                                {(operationMode === "production"
                                    ? ["task_id", "fms_task_id", "pick_station", "drop_station", "robotId", "robotName", "status", "message", "created_at"]
                                    : ["task_id", "station", "robotName", "status", "message", "created_at"]
                                ).map(col => (
                                    <label key={col} className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={visibleColumns[col as keyof typeof visibleColumns]}
                                            onChange={(e) => setVisibleColumns({ ...visibleColumns, [col]: e.target.checked })}
                                            className="rounded border-border text-primary"
                                        />
                                        <span className="capitalize text-foreground/90">
                                            {col
                                                .replace(/_/g, ' ')
                                                .replace('robotId', 'robot id')
                                                .replace('robotName', 'robot name')}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </details>
                    </div>
                )}
            </div>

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

            {/* Loading State */}
            {loading && <LoadingSkeleton />}

            {/* Error State */}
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

            {/* Empty State */}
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

            {/* Content Views */}
            {!loading && !error && processedRows.length > 0 && (
                <>
                    {viewMode === "table" && (
                        <div className="overflow-x-auto rounded-lg border bg-card shadow-sm">
                            <Table>
                                <TableHeader>
                                    <tr className="bg-muted text-foreground">
                                        <TableHead className="w-10 text-foreground">
                                            <input
                                                type="checkbox"
                                                checked={selectedRows.size === processedRows.length && processedRows.length > 0}
                                                onChange={selectAll}
                                                className="rounded border-border"
                                            />
                                        </TableHead>
                                        <TableHead className="w-10 text-foreground"></TableHead>
                                        {visibleColumns.task_id && (
                                            <TableHead className="cursor-pointer text-foreground transition-colors hover:bg-muted/80" onClick={() => handleSort("task_id")}>
                                                <div className="flex items-center gap-2 font-semibold">
                                                    Task ID
                                                    {sortField === "task_id" && (
                                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                                    )}
                                                </div>
                                            </TableHead>
                                        )}
                                        {operationMode === "production" && visibleColumns.fms_task_id && (
                                            <TableHead className="cursor-pointer text-foreground transition-colors hover:bg-muted/80" onClick={() => handleSort("fms_task_id")}>
                                                <div className="flex items-center gap-2 font-semibold">
                                                    FMS Task ID
                                                    {sortField === "fms_task_id" && (
                                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                                    )}
                                                </div>
                                            </TableHead>
                                        )}
                                        {operationMode === "test" && visibleColumns.station && (
                                            <TableHead className="cursor-pointer text-foreground transition-colors hover:bg-muted/80" onClick={() => handleSort("station")}>
                                                <div className="flex items-center gap-2 font-semibold">
                                                    Station
                                                    {sortField === "station" && (
                                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                                    )}
                                                </div>
                                            </TableHead>
                                        )}
                                        {operationMode === "production" && visibleColumns.pick_station && (
                                            <TableHead className="cursor-pointer text-foreground transition-colors hover:bg-muted/80" onClick={() => handleSort("pick_station")}>
                                                <div className="flex items-center gap-2 font-semibold">
                                                    Pick Station
                                                    {sortField === "pick_station" && (
                                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                                    )}
                                                </div>
                                            </TableHead>
                                        )}
                                        {operationMode === "production" && visibleColumns.drop_station && (
                                            <TableHead className="cursor-pointer text-foreground transition-colors hover:bg-muted/80" onClick={() => handleSort("drop_station")}>
                                                <div className="flex items-center gap-2 font-semibold">
                                                    Drop Station
                                                    {sortField === "drop_station" && (
                                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                                    )}
                                                </div>
                                            </TableHead>
                                        )}
                                        {operationMode === "production" && visibleColumns.robotId && (
                                            <TableHead className="cursor-pointer text-foreground transition-colors hover:bg-muted/80" onClick={() => handleSort("robotId")}>
                                                <div className="flex items-center gap-2 font-semibold">
                                                    Robot ID
                                                    {sortField === "robotId" && (
                                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                                    )}
                                                </div>
                                            </TableHead>
                                        )}
                                        {visibleColumns.robotName && (
                                            <TableHead className="cursor-pointer text-foreground transition-colors hover:bg-muted/80" onClick={() => handleSort("robotName")}>
                                                <div className="flex items-center gap-2 font-semibold">
                                                    Robot Name
                                                    {sortField === "robotName" && (
                                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                                    )}
                                                </div>
                                            </TableHead>
                                        )}
                                        {visibleColumns.status && (
                                            <TableHead className="cursor-pointer text-foreground transition-colors hover:bg-muted/80" onClick={() => handleSort("status")}>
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
                                            <TableHead className="cursor-pointer text-foreground transition-colors hover:bg-muted/80" onClick={() => handleSort("created_at")}>
                                                <div className="flex items-center gap-2 font-semibold">
                                                    Created
                                                    {sortField === "created_at" && (
                                                        <span className="text-primary/80">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                                    )}
                                                </div>
                                            </TableHead>
                                        )}
                                        {operationMode === "production" && (
                                            <TableHead className="text-foreground">Actions</TableHead>
                                        )}
                                    </tr>
                                </TableHeader>
                                <TableBody>
                                    {processedRows.map((r, index) => (
                                        <React.Fragment key={r.id}>
                                            <TableRow className={`transition-all duration-200 ${getRowStyle(r.status)} ${selectedRows.has(r.id) ? 'ring-2 ring-primary/60 ring-inset' : ''}`}>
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
                                                        {r.fms_task_id ? highlightText(r.fms_task_id) : <span className="text-muted-foreground/80 italic">-</span>}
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
                                                        <div className="truncate text-foreground/90">{r.message ?? <span className="text-muted-foreground/80 italic">-</span>}</div>
                                                    </TableCell>
                                                )}
                                                {visibleColumns.created_at && (
                                                    <TableCell className="text-sm">
                                                        <div className="font-medium text-foreground">{formatDateOnly(r.created_at)}</div>
                                                        <div className="text-xs text-muted-foreground">
                                                            {formatTimeOnly(r.created_at)}
                                                        </div>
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

                                            {/* BASIC TASK DETAILS */}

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

                                            {/* LIFECYCLE TIMELINE */}

                                            <div className="mt-6">

                                            <h3 className="font-semibold mb-2">
                                            Task Execution Timeline
                                            </h3>

                                            <div className="space-y-3">
                                                {timelineLoading[r.task_id] && (
                                                <div className="text-sm text-muted-foreground">
                                                    Loading timeline...
                                                </div>
                                                )}

                                                {!timelineLoading[r.task_id] &&
                                                (!taskLifecycle[r.task_id] || taskLifecycle[r.task_id].length === 0) && (
                                                <div className="text-sm text-muted-foreground">
                                                    No lifecycle events recorded yet
                                                </div>
                                                )}

                                                {!timelineLoading[r.task_id] &&
                                                taskLifecycle[r.task_id] && (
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
                                                        const previousStage =
                                                            prevEvent
                                                                ? (prevEvent as TaskLifecycleEvent & { stage?: string }).stage ??
                                                                  formatLifecycleStage(getLifecycleStageKey(prevEvent))
                                                                : null;
                                                        return (
                                                            <div
                                                                key={`${event.created_at}-${idx}`}
                                                                className="group relative rounded-xl border border-border/70 bg-card/70 p-4 pl-10 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                                                            >
                                                                <div className={`absolute left-1.5 top-5 h-3.5 w-3.5 rounded-full ring-4 ring-background ${getStatusDotClass(event.status)}`} />
                                                                <div className="flex flex-wrap items-start justify-between gap-4">
                                                                    <div className="min-w-[220px]">
                                                                        <div className="flex flex-wrap items-center gap-2">
                                                                            <span className="text-sm font-semibold text-foreground">
                                                                                {previousStage ? `${previousStage} -> ${currentStage}` : currentStage}
                                                                            </span>
                                                                            <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${getStatusStyle(event.status)}`}>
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
                                                                        <div className="font-mono text-sm text-foreground/90">{formatTimeOnly(event.created_at)}</div>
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
                    )}

                    {viewMode === "cards" && <CardView />}
                    {viewMode === "timeline" && <TimelineView />}

                    {/* Pagination */}
                    <div className="mt-6 flex flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
                        <div className="text-sm text-muted-foreground">
                            Showing <strong className="text-foreground">{processedRows.length}</strong> of <strong className="text-foreground">{total}</strong> items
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
