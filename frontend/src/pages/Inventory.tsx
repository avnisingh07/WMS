import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "../components/ui/table";
import { fetchTestInventory } from "../modules/test/api/test.api";
import { fetchProductionInventory } from "../modules/production/api/production.api";

type InventoryRow = {
    id: number;
    task_id: string;
    station: string;
    robotName: string;
    robotId: string;
    status: string;
    message?: string;
    created_at: string;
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
        station: true,
        robotName: true,
        status: true,
        message: true,
        created_at: true,
    });
    const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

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

    // Debounced search
    useEffect(() => {
        const timer = setTimeout(() => {
            setSearch(searchInput);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const loadTestPage = useCallback(async (pageNumber: number, limit: number) => {
        setTestLoading(true);
        setTestError(null);

        try {
            const { rows: fetched, total: t } = await fetchTestInventory(pageNumber, limit);
            setTestRows(fetched as InventoryRow[]);
            setTestTotal(t as number);
            setTestPage(pageNumber);
            setTestPageSize(limit);
        } catch (e: any) {
            setTestError(e.message || "Failed to load test inventory");
            showToast(e.message || "Failed to load test inventory", "error");
        } finally {
            setTestLoading(false);
        }
    }, []);

    const loadProductionPage = useCallback(async (pageNumber: number, limit: number) => {
        setProductionLoading(true);
        setProductionError(null);

        try {
            const { rows: fetched, total: t } = await fetchProductionInventory(pageNumber, limit);
            setProductionRows(fetched as InventoryRow[]);
            setProductionTotal(t as number);
            setProductionPage(pageNumber);
            setProductionPageSize(limit);
        } catch (e: any) {
            setProductionError(e.message || "Failed to load production inventory");
            showToast(e.message || "Failed to load production inventory", "error");
        } finally {
            setProductionLoading(false);
        }
    }, []);

    const loadActivePage = useCallback(
        async (mode: OperationMode, pageNumber: number, limit: number) => {
            if (mode === "production") {
                await loadProductionPage(pageNumber, limit);
                return;
            }
            await loadTestPage(pageNumber, limit);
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
            loadActivePage(operationMode, page, pageSize);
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
        const stations = new Set(rows.map(r => r.station));
        return Array.from(stations).sort();
    }, [rows]);

    // Filtered and sorted rows
    const processedRows = useMemo(() => {
        let filtered = rows;

        // Search filter
        if (search) {
            const s = search.toLowerCase();
            filtered = filtered.filter((r) =>
                r.task_id.toLowerCase().includes(s) ||
                r.station.toLowerCase().includes(s) ||
                r.robotName.toLowerCase().includes(s) ||
                r.robotId.toLowerCase().includes(s) ||
                (r.message && r.message.toLowerCase().includes(s))
            );
        }

        // Status filter
        if (statusFilter !== "all") {
            filtered = filtered.filter(r => r.status === statusFilter);
        }

        // Date range filter
        if (dateRange.start) {
            filtered = filtered.filter(r => new Date(r.created_at) >= new Date(dateRange.start));
        }
        if (dateRange.end) {
            filtered = filtered.filter(r => new Date(r.created_at) <= new Date(dateRange.end));
        }

        // Sorting
        if (sortField) {
            filtered = [...filtered].sort((a, b) => {
                const aVal = a[sortField];
                const bVal = b[sortField];
                
                if (aVal === undefined || aVal === null) return 1;
                if (bVal === undefined || bVal === null) return -1;
                
                let comparison = 0;
                if (typeof aVal === "string" && typeof bVal === "string") {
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
            uniqueRobots: new Set(rows.map(r => r.robotId)).size,
            uniqueStations: new Set(rows.map(r => r.station)).size,
        };
    }, [rows, processedRows, total]);

    // Sorting handler
    const handleSort = (field: SortField) => {
        if (sortField === field) {
            setSortDirection(sortDirection === "asc" ? "desc" : "asc");
        } else {
            setSortField(field);
            setSortDirection("asc");
        }
    };

    // Row expansion
    const toggleRowExpansion = (id: number) => {
        const newExpanded = new Set(expandedRows);
        if (newExpanded.has(id)) {
            newExpanded.delete(id);
        } else {
            newExpanded.add(id);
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
            ["task_id", "station", "robotName", "robotId", "status", "message", "created_at"].join(","),
            ...selectedData.map((r) =>
                [r.task_id, r.station, r.robotName, r.robotId, r.status, (r.message ?? "").replace(/\n/g, " "), r.created_at]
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
            CREATED: "bg-blue-50 text-blue-700 border-blue-300",
            ACCEPTED: "bg-green-50 text-green-700 border-green-300",
            COMPLETED: "bg-gray-50 text-gray-700 border-gray-300",
            FAILED: "bg-red-50 text-red-700 border-red-300",
            PENDING: "bg-yellow-50 text-yellow-700 border-yellow-300",
            IN_PROGRESS: "bg-indigo-50 text-indigo-700 border-indigo-300",
            CANCELLED: "bg-orange-50 text-orange-700 border-orange-300",
        };
        return styles[status] || "bg-gray-50 text-gray-700 border-gray-300";
    };

    // Row background color based on status - subtle shades
    const getRowStyle = (status: string) => {
        const styles: Record<string, string> = {
            CREATED: "bg-blue-50 bg-opacity-30 hover:bg-blue-50 hover:bg-opacity-50",
            ACCEPTED: "bg-green-50 bg-opacity-30 hover:bg-green-50 hover:bg-opacity-50",
            COMPLETED: "bg-gray-50 bg-opacity-30 hover:bg-gray-50 hover:bg-opacity-50",
            FAILED: "bg-red-50 bg-opacity-30 hover:bg-red-50 hover:bg-opacity-50",
            PENDING: "bg-yellow-50 bg-opacity-30 hover:bg-yellow-50 hover:bg-opacity-50",
            IN_PROGRESS: "bg-indigo-50 bg-opacity-30 hover:bg-indigo-50 hover:bg-opacity-50",
            CANCELLED: "bg-orange-50 bg-opacity-30 hover:bg-orange-50 hover:bg-opacity-50",
        };
        return styles[status] || "bg-white hover:bg-gray-50";
    };

    // Highlight search terms
    const highlightText = (text: string) => {
        if (!search) return text;
        const parts = text.split(new RegExp(`(${search})`, 'gi'));
        return parts.map((part, i) => 
            part.toLowerCase() === search.toLowerCase() 
                ? <mark key={i} className="bg-yellow-200 px-1 rounded">{part}</mark>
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

    // Loading skeleton
    const LoadingSkeleton = () => (
        <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
                <div key={i} className="h-16 bg-gray-200 animate-pulse rounded-lg"></div>
            ))}
        </div>
    );

    // Card view
    const CardView = () => (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {processedRows.map((r) => (
                <div key={r.id} className={`border rounded-lg p-4 transition-all duration-200 hover:shadow-lg ${selectedRows.has(r.id) ? 'ring-2 ring-blue-500 border-blue-500' : 'border-gray-200'} ${getRowStyle(r.status)} shadow-sm bg-white`}>
                    <div className="flex items-start justify-between mb-3">
                        <input
                            type="checkbox"
                            checked={selectedRows.has(r.id)}
                            onChange={() => toggleRowSelection(r.id)}
                            className="mt-1 rounded border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-500"
                        />
                        <span className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${getStatusStyle(r.status)}`}>
                            {r.status}
                        </span>
                    </div>
                    <div className="space-y-3 text-sm">
                        <div className="border-b border-gray-200 pb-2">
                            <span className="text-gray-500 text-xs font-medium uppercase tracking-wide">Task ID</span>
                            <div className="mt-1 font-mono font-semibold text-gray-900">{highlightText(r.task_id)}</div>
                        </div>
                        <div className="border-b border-gray-200 pb-2">
                            <span className="text-gray-500 text-xs font-medium uppercase tracking-wide">Station</span>
                            <div className="mt-1 font-medium text-gray-900">{highlightText(r.station)}</div>
                        </div>
                        <div className="border-b border-gray-200 pb-2">
                            <span className="text-gray-500 text-xs font-medium uppercase tracking-wide">Robot</span>
                            <div className="mt-1">
                                <div className="font-medium text-gray-900">{highlightText(r.robotName)}</div>
                                <div className="text-xs text-gray-500 font-mono mt-1">{r.robotId}</div>
                            </div>
                        </div>
                        {r.message && (
                            <div className="border-b border-gray-200 pb-2">
                                <span className="text-gray-500 text-xs font-medium uppercase tracking-wide">Message</span>
                                <p className="mt-1 text-gray-700 line-clamp-2">{r.message}</p>
                            </div>
                        )}
                        <div className="flex items-center gap-2 text-xs text-gray-500 pt-1">
                            <span>{new Date(r.created_at).toLocaleString()}</span>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );

    // Timeline view
    const TimelineView = () => {
        const groupedByDate = processedRows.reduce((acc, r) => {
            const date = new Date(r.created_at).toLocaleDateString();
            if (!acc[date]) acc[date] = [];
            acc[date].push(r);
            return acc;
        }, {} as Record<string, InventoryRow[]>);

        return (
            <div className="space-y-6">
                {Object.entries(groupedByDate).map(([date, items]) => (
                    <div key={date}>
                        <div className="flex items-center mb-4">
                            <div className="bg-gray-800 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow">
                                {date}
                            </div>
                            <div className="flex-1 h-px bg-gray-300 ml-4"></div>
                            <div className="bg-gray-100 text-gray-700 px-3 py-1 rounded-lg text-sm font-medium ml-4 border border-gray-300">
                                {items.length} tasks
                            </div>
                        </div>
                        <div className="space-y-2 ml-8">
                            {items.map((r) => (
                                <div key={r.id} className={`flex items-center gap-4 p-3 border-l-4 border-blue-600 rounded-r-lg shadow-sm transition-all duration-200 hover:shadow-md ${getRowStyle(r.status)} bg-white`}>
                                    <div className="bg-gray-100 text-gray-700 text-xs font-mono w-20 text-center py-1.5 px-2 rounded border border-gray-300">
                                        {new Date(r.created_at).toLocaleTimeString()}
                                    </div>
                                    <div className="flex-1">
                                        <div className="font-semibold text-gray-900">{r.task_id}</div>
                                        <div className="text-sm text-gray-600 mt-1 flex items-center gap-3">
                                            <span className="font-medium">{r.station}</span>
                                            <span className="text-gray-400">•</span>
                                            <span>{r.robotName}</span>
                                        </div>
                                    </div>
                                    <span className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${getStatusStyle(r.status)}`}>
                                        {r.status}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="p-6 max-w-[1600px] mx-auto">
            {/* Toast Notification */}
            {toast && (
                <div className={`fixed top-4 right-4 px-6 py-3 rounded-lg shadow-lg z-50 ${toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'} text-white font-medium border ${toast.type === 'success' ? 'border-green-700' : 'border-red-700'}`}>
                    {toast.message}
                </div>
            )}

            {/* Header */}
            <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">
                            Inventory Dashboard
                        </h1>
                        <p className="text-sm text-gray-600 mt-2 flex items-center gap-2">
                            <span className="inline-block w-2 h-2 bg-green-500 rounded-full"></span>
                            Warehouse Management System - Real-time Task Tracking
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => loadActivePage(operationMode, page, pageSize)}
                            className="p-2 bg-white border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 hover:border-gray-400 transition-all shadow-sm"
                            title="Refresh"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                        </button>
                        <label className="flex items-center gap-2 text-sm cursor-pointer px-3 py-2 bg-white rounded-lg border-2 border-gray-300 hover:border-gray-400 transition-all shadow-sm">
                            <input
                                type="checkbox"
                                checked={autoRefresh}
                                onChange={(e) => setAutoRefresh(e.target.checked)}
                                className="rounded border-gray-400 text-blue-600 focus:ring-2 focus:ring-blue-500"
                            />
                            <span className="font-medium text-gray-700">Auto-refresh (5s)</span>
                        </label>
                    </div>
                </div>

                {!lockedMode && (
                    <div className="flex items-center gap-3 mb-4">
                        <span className="text-sm font-semibold text-gray-600">
                            Mode:
                        </span>

                        <div className="flex border border-gray-300 rounded-lg overflow-hidden">
                            <button
                                onClick={() => setOperationMode("test")}
                                className={`px-4 py-2 text-sm font-medium transition-all ${
                                    operationMode === "test"
                                        ? "bg-blue-600 text-white"
                                        : "bg-white text-gray-700 hover:bg-gray-50"
                                }`}
                            >
                                Test
                            </button>

                            <button
                                onClick={() => setOperationMode("production")}
                                className={`px-4 py-2 text-sm font-medium transition-all ${
                                    operationMode === "production"
                                        ? "bg-blue-600 text-white"
                                        : "bg-white text-gray-700 hover:bg-gray-50"
                                }`}
                            >
                                Production
                            </button>
                        </div>
                    </div>
                )}

                {/* Stats Cards */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
                    <div className="bg-white border-2 border-gray-200 p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow">
                        <div className="text-xs text-gray-500 uppercase font-semibold tracking-wide">Total Tasks</div>
                        <div className="text-3xl font-bold mt-1 text-gray-900">{stats.total}</div>
                        <div className="text-xs text-gray-400 mt-1">All records</div>
                    </div>
                    <div className="bg-white border-2 border-blue-200 p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow">
                        <div className="text-xs text-blue-600 uppercase font-semibold tracking-wide">Filtered</div>
                        <div className="text-3xl font-bold mt-1 text-blue-700">{stats.filtered}</div>
                        <div className="text-xs text-gray-400 mt-1">Current view</div>
                    </div>
                    <div className="bg-white border-2 border-indigo-200 p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow">
                        <div className="text-xs text-indigo-600 uppercase font-semibold tracking-wide">Robots</div>
                        <div className="text-3xl font-bold mt-1 text-indigo-700">{stats.uniqueRobots}</div>
                        <div className="text-xs text-gray-400 mt-1">Active robots</div>
                    </div>
                    <div className="bg-white border-2 border-green-200 p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow">
                        <div className="text-xs text-green-600 uppercase font-semibold tracking-wide">Stations</div>
                        <div className="text-3xl font-bold mt-1 text-green-700">{stats.uniqueStations}</div>
                        <div className="text-xs text-gray-400 mt-1">Work stations</div>
                    </div>
                    <div className="bg-white border-2 border-gray-200 p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow">
                        <div className="text-xs text-gray-500 uppercase font-semibold tracking-wide">Selected</div>
                        <div className="text-3xl font-bold mt-1 text-gray-900">{selectedRows.size}</div>
                        <div className="text-xs text-gray-400 mt-1">Items selected</div>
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
            <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4 shadow-sm">
                <div className="flex flex-wrap gap-3 mb-3">
                    {/* Search */}
                    <div className="flex-1 min-w-[200px]">
                        <div className="relative">
                            <input
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder="Search task, station, robot, message..."
                                className="w-full border border-gray-300 rounded-lg px-4 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                            />
                            {searchInput && (
                                <button
                                    onClick={() => setSearchInput("")}
                                    className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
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
                        className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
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
                        className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="From"
                    />
                    <input
                        type="date"
                        value={dateRange.end}
                        onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                        className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="To"
                    />

                    {/* Page Size */}
                    <select
                        value={pageSize}
                        onChange={(e) => loadActivePage(operationMode, 1, Number(e.target.value))}
                        className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    >
                        <option value={25}>25 per page</option>
                        <option value={50}>50 per page</option>
                        <option value={100}>100 per page</option>
                        <option value={200}>200 per page</option>
                    </select>

                    {/* Clear Filters */}
                    <button
                        onClick={clearFilters}
                        className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-all border border-gray-300"
                    >
                        Clear Filters
                    </button>
                </div>

                {/* View Mode and Actions */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-600 font-medium">View:</span>
                        <div className="flex border border-gray-300 rounded-lg overflow-hidden">
                            <button
                                onClick={() => setViewMode("table")}
                                className={`px-4 py-2 text-sm font-medium transition-all ${viewMode === "table" ? "bg-blue-600 text-white" : "bg-white hover:bg-gray-50 text-gray-700"}`}
                            >
                                Table
                            </button>
                            <button
                                onClick={() => setViewMode("cards")}
                                className={`px-4 py-2 text-sm font-medium border-x border-gray-300 transition-all ${viewMode === "cards" ? "bg-blue-600 text-white" : "bg-white hover:bg-gray-50 text-gray-700"}`}
                            >
                                Cards
                            </button>
                            <button
                                onClick={() => setViewMode("timeline")}
                                className={`px-4 py-2 text-sm font-medium transition-all ${viewMode === "timeline" ? "bg-blue-600 text-white" : "bg-white hover:bg-gray-50 text-gray-700"}`}
                            >
                                Timeline
                            </button>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {selectedRows.size > 0 && (
                            <button
                                onClick={() => setSelectedRows(new Set())}
                                className="px-3 py-2 text-sm text-gray-600 hover:text-gray-800 font-medium"
                            >
                                Clear Selection ({selectedRows.size})
                            </button>
                        )}
                        <button
                            onClick={exportCSV}
                            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-all shadow-sm flex items-center gap-2"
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
                    <div className="mt-3 pt-3 border-t border-gray-200">
                        <details className="text-sm">
                            <summary className="cursor-pointer text-gray-600 hover:text-gray-800 font-medium">Column Visibility</summary>
                            <div className="flex gap-4 mt-3 flex-wrap">
                                {Object.keys(visibleColumns).map(col => (
                                    <label key={col} className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={visibleColumns[col as keyof typeof visibleColumns]}
                                            onChange={(e) => setVisibleColumns({ ...visibleColumns, [col]: e.target.checked })}
                                            className="rounded border-gray-300 text-blue-600"
                                        />
                                        <span className="capitalize text-gray-700">{col.replace('_', ' ')}</span>
                                    </label>
                                ))}
                            </div>
                        </details>
                    </div>
                )}
            </div>

            {/* Loading State */}
            {loading && <LoadingSkeleton />}

            {/* Error State */}
            {error && (
                <div className="bg-red-50 border-2 border-red-300 text-red-700 px-6 py-4 rounded-lg shadow-sm">
                    <div className="flex items-start gap-3">
                        <svg className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
                <div className="text-center py-16 bg-white rounded-lg border-2 border-dashed border-gray-300">
                    <svg className="w-16 h-16 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                    </svg>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">No tasks found</h3>
                    <p className="text-gray-600 mb-4">Try adjusting your filters or search terms</p>
                    <button
                        onClick={clearFilters}
                        className="bg-blue-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-blue-700 transition-all shadow-sm"
                    >
                        Reset Filters
                    </button>
                </div>
            )}

            {/* Content Views */}
            {!loading && !error && processedRows.length > 0 && (
                <>
                    {viewMode === "table" && (
                        <div className="border rounded-lg overflow-hidden bg-white shadow-sm">
                            <Table>
                                <TableHeader>
                                    <tr className="bg-gray-800 text-white">
                                        <TableHead className="w-10 text-white">
                                            <input
                                                type="checkbox"
                                                checked={selectedRows.size === processedRows.length && processedRows.length > 0}
                                                onChange={selectAll}
                                                className="rounded border-white"
                                            />
                                        </TableHead>
                                        <TableHead className="w-10 text-white"></TableHead>
                                        {visibleColumns.task_id && (
                                            <TableHead className="cursor-pointer hover:bg-gray-700 transition-colors text-white" onClick={() => handleSort("task_id")}>
                                                <div className="flex items-center gap-2 font-semibold">
                                                    Task ID
                                                    {sortField === "task_id" && (
                                                        <span className="text-blue-300">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                                    )}
                                                </div>
                                            </TableHead>
                                        )}
                                        {visibleColumns.station && (
                                            <TableHead className="cursor-pointer hover:bg-gray-700 transition-colors text-white" onClick={() => handleSort("station")}>
                                                <div className="flex items-center gap-2 font-semibold">
                                                    Station
                                                    {sortField === "station" && (
                                                        <span className="text-blue-300">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                                    )}
                                                </div>
                                            </TableHead>
                                        )}
                                        {visibleColumns.robotName && (
                                            <TableHead className="cursor-pointer hover:bg-gray-700 transition-colors text-white" onClick={() => handleSort("robotName")}>
                                                <div className="flex items-center gap-2 font-semibold">
                                                    Robot
                                                    {sortField === "robotName" && (
                                                        <span className="text-blue-300">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                                    )}
                                                </div>
                                            </TableHead>
                                        )}
                                        {visibleColumns.status && (
                                            <TableHead className="cursor-pointer hover:bg-gray-700 transition-colors text-white" onClick={() => handleSort("status")}>
                                                <div className="flex items-center gap-2 font-semibold">
                                                    Status
                                                    {sortField === "status" && (
                                                        <span className="text-blue-300">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                                    )}
                                                </div>
                                            </TableHead>
                                        )}
                                        {visibleColumns.message && <TableHead className="text-white font-semibold">Message</TableHead>}
                                        {visibleColumns.created_at && (
                                            <TableHead className="cursor-pointer hover:bg-gray-700 transition-colors text-white" onClick={() => handleSort("created_at")}>
                                                <div className="flex items-center gap-2 font-semibold">
                                                    Created
                                                    {sortField === "created_at" && (
                                                        <span className="text-blue-300">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                                    )}
                                                </div>
                                            </TableHead>
                                        )}
                                    </tr>
                                </TableHeader>
                                <TableBody>
                                    {processedRows.map((r, index) => (
                                        <React.Fragment key={r.id}>
                                            <TableRow className={`transition-all duration-200 ${getRowStyle(r.status)} ${selectedRows.has(r.id) ? 'ring-2 ring-blue-500 ring-inset' : ''}`}>
                                                <TableCell>
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedRows.has(r.id)}
                                                        onChange={() => toggleRowSelection(r.id)}
                                                        className="rounded border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-500"
                                                    />
                                                </TableCell>
                                                <TableCell>
                                                    <button
                                                        onClick={() => toggleRowExpansion(r.id)}
                                                        className="text-gray-500 hover:text-blue-600 transition-colors p-1"
                                                    >
                                                        {expandedRows.has(r.id) ? "▼" : "▶"}
                                                    </button>
                                                </TableCell>
                                                {visibleColumns.task_id && (
                                                    <TableCell className="font-mono text-sm font-medium text-gray-900">
                                                        {highlightText(r.task_id)}
                                                    </TableCell>
                                                )}
                                                {visibleColumns.station && (
                                                    <TableCell>
                                                        <span className="text-gray-700 font-medium">
                                                            {highlightText(r.station)}
                                                        </span>
                                                    </TableCell>
                                                )}
                                                {visibleColumns.robotName && (
                                                    <TableCell>
                                                        <div className="font-medium text-gray-900">{highlightText(r.robotName)}</div>
                                                        <div className="text-xs text-gray-500 font-mono">{r.robotId}</div>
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
                                                        <div className="truncate text-gray-700">{r.message ?? <span className="text-gray-400 italic">-</span>}</div>
                                                    </TableCell>
                                                )}
                                                {visibleColumns.created_at && (
                                                    <TableCell className="text-sm">
                                                        <div className="font-medium text-gray-900">{new Date(r.created_at).toLocaleDateString()}</div>
                                                        <div className="text-xs text-gray-500">
                                                            {new Date(r.created_at).toLocaleTimeString()}
                                                        </div>
                                                    </TableCell>
                                                )}
                                            </TableRow>
                                            {expandedRows.has(r.id) && (
                                                <tr>
                                                    <td colSpan={Object.values(visibleColumns).filter(Boolean).length + 2} className="bg-gray-50 p-6 border-t border-b border-gray-200">
                                                        <div className="space-y-4 text-sm">
                                                            <div className="flex items-center gap-2 text-base font-semibold text-gray-800 mb-3 border-b border-gray-300 pb-2">
                                                                Detailed Information
                                                            </div>
                                                            <div className="grid grid-cols-2 gap-4">
                                                                <div className="bg-white p-3 rounded border border-gray-200">
                                                                    <strong className="text-gray-600 text-xs uppercase tracking-wide">Task ID</strong>
                                                                    <div className="font-mono mt-1 text-gray-900">{r.task_id}</div>
                                                                </div>
                                                                <div className="bg-white p-3 rounded border border-gray-200">
                                                                    <strong className="text-gray-600 text-xs uppercase tracking-wide">Robot Details</strong>
                                                                    <div className="mt-1 text-gray-900">
                                                                        <div className="font-medium">{r.robotName}</div>
                                                                        <div className="text-xs text-gray-600 font-mono mt-1">ID: {r.robotId}</div>
                                                                    </div>
                                                                </div>
                                                                <div className="bg-white p-3 rounded border border-gray-200">
                                                                    <strong className="text-gray-600 text-xs uppercase tracking-wide">Station</strong>
                                                                    <div className="mt-1 text-gray-900 font-medium">{r.station}</div>
                                                                </div>
                                                                <div className="bg-white p-3 rounded border border-gray-200">
                                                                    <strong className="text-gray-600 text-xs uppercase tracking-wide">Status</strong>
                                                                    <div className="mt-1">
                                                                        <span className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${getStatusStyle(r.status)}`}>
                                                                            {r.status}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            {r.message && (
                                                                <div className="bg-white p-3 rounded border border-gray-200">
                                                                    <strong className="text-gray-600 text-xs uppercase tracking-wide">Message</strong>
                                                                    <div className="mt-1 text-gray-700 whitespace-pre-wrap">{r.message}</div>
                                                                </div>
                                                            )}
                                                            <div className="bg-white p-3 rounded border border-gray-200">
                                                                <strong className="text-gray-600 text-xs uppercase tracking-wide">Timestamp</strong>
                                                                <div className="mt-1 text-gray-900 font-mono text-sm">{new Date(r.created_at).toLocaleString()}</div>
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
                    <div className="flex items-center justify-between mt-6 bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="text-sm text-gray-600">
                            Showing <strong className="text-gray-900">{processedRows.length}</strong> of <strong className="text-gray-900">{total}</strong> items
                            {selectedRows.size > 0 && (
                                <span className="ml-2">
                                    • <strong className="text-blue-600">{selectedRows.size}</strong> selected
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => loadActivePage(operationMode, 1, pageSize)}
                                disabled={page === 1}
                                className="px-3 py-2 bg-white text-gray-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-all text-sm font-medium border border-gray-300"
                            >
                                First
                            </button>
                            <button
                                onClick={() => loadActivePage(operationMode, Math.max(1, page - 1), pageSize)}
                                disabled={page === 1}
                                className="px-3 py-2 bg-white text-gray-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-all text-sm font-medium border border-gray-300"
                            >
                                ← Previous
                            </button>
                            <div className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold">
                                Page {page} of {totalPages}
                            </div>
                            <button
                                onClick={() => loadActivePage(operationMode, Math.min(totalPages, page + 1), pageSize)}
                                disabled={page === totalPages}
                                className="px-3 py-2 bg-white text-gray-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-all text-sm font-medium border border-gray-300"
                            >
                                Next →
                            </button>
                            <button
                                onClick={() => loadActivePage(operationMode, totalPages, pageSize)}
                                disabled={page === totalPages}
                                className="px-3 py-2 bg-white text-gray-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-all text-sm font-medium border border-gray-300"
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
