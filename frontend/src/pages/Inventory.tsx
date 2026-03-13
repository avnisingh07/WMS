import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { fetchProductionInventory } from "../modules/production/api/production.api";

type InventoryRow = {
  id: number;
  task_id: string;
  pick_station?: string;
  drop_station?: string;
  robotName: string;
  status: string;
  message?: string;
  created_at: string;
};

type SortField = keyof InventoryRow | null;
type SortDirection = "asc" | "desc";
type ViewMode = "table" | "cards" | "timeline";
type VisibleColumns = {
  task_id: boolean;
  pick_station: boolean;
  drop_station: boolean;
  robotName: boolean;
  status: boolean;
  message: boolean;
  created_at: boolean;
};

const PRODUCTION_COLUMN_NAMES = [
  "id",
  "task_id",
  "pick_station",
  "drop_station",
  "robot_name",
  "status",
  "message",
  "created_at",
];

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export default function Inventory() {
  const [rows, setRows] = useState<InventoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [sortField, setSortField] = useState<SortField>("created_at");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set());
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<VisibleColumns>({
    task_id: true,
    pick_station: true,
    drop_station: true,
    robotName: true,
    status: true,
    message: true,
    created_at: true,
  });
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const visibleColumnCount = Object.values(visibleColumns).filter(Boolean).length;

  const getStationLabel = useCallback(
    (row: InventoryRow) => `${row.pick_station ?? "UNKNOWN"} -> ${row.drop_station ?? "UNKNOWN"}`,
    []
  );

  const showToast = useCallback((message: string, type: "success" | "error") => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3000);
  }, []);

  const loadProductionPage = useCallback(
    async (pageNumber: number, limit: number) => {
      setLoading(true);
      setError(null);

      try {
        const { rows: fetchedRows, total: fetchedTotal } = await fetchProductionInventory(pageNumber, limit);
        setRows(fetchedRows as InventoryRow[]);
        setTotal(fetchedTotal as number);
        setPage(pageNumber);
        setPageSize(limit);
      } catch (err: any) {
        const message = err?.message || "Failed to load production inventory";
        setError(message);
        showToast(message, "error");
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    void loadProductionPage(1, 25);
  }, [loadProductionPage]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!autoRefresh) {
      return;
    }

    const interval = window.setInterval(() => {
      void loadProductionPage(page, pageSize);
    }, 5000);

    return () => window.clearInterval(interval);
  }, [autoRefresh, loadProductionPage, page, pageSize]);

  const uniqueStatus = useMemo(() => {
    const statusSet = new Set(rows.map((row) => row.status));
    return Array.from(statusSet).sort();
  }, [rows]);

  const processedRows = useMemo(() => {
    let filtered = rows;

    if (search) {
      const normalizedSearch = search.toLowerCase();
      filtered = filtered.filter((row) =>
        row.task_id.toLowerCase().includes(normalizedSearch) ||
        getStationLabel(row).toLowerCase().includes(normalizedSearch) ||
        row.robotName.toLowerCase().includes(normalizedSearch) ||
        (row.message && row.message.toLowerCase().includes(normalizedSearch))
      );
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter((row) => row.status === statusFilter);
    }

    if (dateRange.start) {
      filtered = filtered.filter((row) => new Date(row.created_at) >= new Date(dateRange.start));
    }

    if (dateRange.end) {
      filtered = filtered.filter((row) => new Date(row.created_at) <= new Date(dateRange.end));
    }

    if (!sortField) {
      return filtered;
    }

    return [...filtered].sort((a, b) => {
      if (sortField === "created_at") {
        const comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return sortDirection === "asc" ? comparison : -comparison;
      }

      const aValue = a[sortField];
      const bValue = b[sortField];

      if (aValue === undefined || aValue === null) {
        return 1;
      }

      if (bValue === undefined || bValue === null) {
        return -1;
      }

      const comparison =
        typeof aValue === "number" && typeof bValue === "number"
          ? aValue - bValue
          : String(aValue).localeCompare(String(bValue));

      return sortDirection === "asc" ? comparison : -comparison;
    });
  }, [dateRange.end, dateRange.start, getStationLabel, rows, search, sortDirection, sortField, statusFilter]);

  const stats = useMemo(
    () => ({
      total,
      filtered: processedRows.length,
      uniqueRobots: new Set(rows.map((row) => row.robotName)).size,
      uniquePickStations: new Set(rows.map((row) => row.pick_station ?? "UNKNOWN")).size,
      uniqueDropStations: new Set(rows.map((row) => row.drop_station ?? "UNKNOWN")).size,
    }),
    [processedRows.length, rows, total]
  );

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
      return;
    }

    setSortField(field);
    setSortDirection("asc");
  };

  const toggleRowExpansion = (id: number) => {
    const nextExpandedRows = new Set(expandedRows);

    if (nextExpandedRows.has(id)) {
      nextExpandedRows.delete(id);
    } else {
      nextExpandedRows.add(id);
    }

    setExpandedRows(nextExpandedRows);
  };

  const toggleRowSelection = (id: number) => {
    const nextSelectedRows = new Set(selectedRows);

    if (nextSelectedRows.has(id)) {
      nextSelectedRows.delete(id);
    } else {
      nextSelectedRows.add(id);
    }

    setSelectedRows(nextSelectedRows);
  };

  const selectAll = () => {
    if (selectedRows.size === processedRows.length) {
      setSelectedRows(new Set());
      return;
    }

    setSelectedRows(new Set(processedRows.map((row) => row.id)));
  };

  const exportCSV = () => {
    const selectedData =
      selectedRows.size > 0
        ? processedRows.filter((row) => selectedRows.has(row.id))
        : processedRows;

    const csv = [
      ["task_id", "pick_station", "drop_station", "robotName", "status", "message", "created_at"].join(","),
      ...selectedData.map((row) =>
        [
          row.task_id,
          row.pick_station ?? "",
          row.drop_station ?? "",
          row.robotName,
          row.status,
          (row.message ?? "").replace(/\n/g, " "),
          row.created_at,
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(",")
      ),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `inventory-${selectedRows.size > 0 ? "selected" : "filtered"}-${new Date().toISOString().split("T")[0]}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${selectedData.length} rows to CSV`, "success");
  };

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

    return styles[status] || "border-border bg-muted/30 text-foreground/90";
  };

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

  const highlightText = (text: string) => {
    if (!search) {
      return text;
    }

    const parts = text.split(new RegExp(`(${escapeRegExp(search)})`, "gi"));

    return parts.map((part, index) =>
      part.toLowerCase() === search.toLowerCase() ? (
        <mark key={index} className="rounded bg-amber-200/70 px-1 text-foreground dark:bg-amber-500/20">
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

  const LoadingSkeleton = () => (
    <div className="space-y-3">
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="h-16 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  );

  const CardView = () => (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {processedRows.map((row) => (
        <div
          key={row.id}
          className={`rounded-lg border p-4 shadow-sm transition-all duration-200 hover:shadow-lg ${selectedRows.has(row.id) ? "border-primary/60 ring-2 ring-primary/60" : "border-border"} ${getRowStyle(row.status)} bg-card`}
        >
          <div className="mb-3 flex items-start justify-between">
            <input
              type="checkbox"
              checked={selectedRows.has(row.id)}
              onChange={() => toggleRowSelection(row.id)}
              className="mt-1 rounded border-border text-primary focus:ring-2 focus:ring-ring"
            />
            <span className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${getStatusStyle(row.status)}`}>
              {row.status}
            </span>
          </div>
          <div className="space-y-3 text-sm">
            <div className="border-b border-border pb-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Task ID</span>
              <div className="mt-1 font-mono font-semibold text-foreground">{highlightText(row.task_id)}</div>
            </div>
            <div className="border-b border-border pb-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Pick Station</span>
              <div className="mt-1 font-medium text-foreground">{highlightText(row.pick_station ?? "UNKNOWN")}</div>
            </div>
            <div className="border-b border-border pb-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Drop Station</span>
              <div className="mt-1 font-medium text-foreground">{highlightText(row.drop_station ?? "UNKNOWN")}</div>
            </div>
            <div className="border-b border-border pb-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Robot</span>
              <div className="mt-1 font-medium text-foreground">{highlightText(row.robotName)}</div>
            </div>
            {row.message && (
              <div className="border-b border-border pb-2">
                <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Message</span>
                <p className="mt-1 line-clamp-2 text-foreground/90">{row.message}</p>
              </div>
            )}
            <div className="pt-1 text-xs text-muted-foreground">
              {new Date(row.created_at).toLocaleString()}
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  const TimelineView = () => {
    const groupedByDate = processedRows.reduce<Record<string, InventoryRow[]>>((accumulator, row) => {
      const date = new Date(row.created_at).toLocaleDateString();
      accumulator[date] = accumulator[date] ? [...accumulator[date], row] : [row];
      return accumulator;
    }, {});

    return (
      <div className="space-y-6">
        {Object.entries(groupedByDate).map(([date, items]) => (
          <div key={date}>
            <div className="mb-4 flex items-center">
              <div className="rounded-lg border border-border bg-muted px-4 py-2 text-sm font-semibold text-foreground shadow">
                {date}
              </div>
              <div className="ml-4 h-px flex-1 bg-border" />
              <div className="ml-4 rounded-lg border border-border bg-muted/40 px-3 py-1 text-sm font-medium text-foreground/90">
                {items.length} tasks
              </div>
            </div>
            <div className="ml-8 space-y-2">
              {items.map((row) => (
                <div
                  key={row.id}
                  className={`flex items-center gap-4 rounded-r-lg border-l-4 border-primary bg-card p-3 shadow-sm transition-all duration-200 hover:shadow-md ${getRowStyle(row.status)}`}
                >
                  <div className="w-20 rounded border border-border bg-muted/40 px-2 py-1.5 text-center font-mono text-xs text-foreground/90">
                    {new Date(row.created_at).toLocaleTimeString()}
                  </div>
                  <div className="flex-1">
                    <div className="font-semibold text-foreground">{row.task_id}</div>
                    <div className="mt-1 flex items-center gap-3 text-sm text-muted-foreground">
                      <span className="font-medium">Pick: {row.pick_station ?? "UNKNOWN"}</span>
                      <span className="text-muted-foreground/80">•</span>
                      <span className="font-medium">Drop: {row.drop_station ?? "UNKNOWN"}</span>
                      <span className="text-muted-foreground/80">•</span>
                      <span>{row.robotName}</span>
                    </div>
                  </div>
                  <span className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${getStatusStyle(row.status)}`}>
                    {row.status}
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
    <div className="min-h-full bg-muted/30">
      <div className="mx-auto max-w-[1600px] p-3 sm:p-4 lg:p-6">
        {toast && (
          <div
            className={`fixed left-1/2 top-4 z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-lg border px-4 py-3 text-center font-medium text-white shadow-lg sm:left-auto sm:right-4 sm:w-auto sm:max-w-none sm:translate-x-0 sm:px-6 ${toast.type === "success" ? "border-green-700 bg-green-600" : "border-red-700 bg-red-600"}`}
          >
            {toast.message}
          </div>
        )}

        <div className="mb-6">
          <div className="mb-2 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Inventory Dashboard</h1>
              <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                <span className="inline-block h-2 w-2 rounded-full bg-green-500" />
                Warehouse Management System - Production task tracking
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => void loadProductionPage(page, pageSize)}
                className="rounded-lg border-2 border-border bg-card p-2 text-foreground/90 shadow-sm transition-all hover:border-border hover:bg-muted/30"
                title="Refresh"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </button>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border-2 border-border bg-card px-3 py-2 text-sm shadow-sm transition-all hover:border-border">
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={(event) => setAutoRefresh(event.target.checked)}
                  className="rounded border-border text-primary focus:ring-2 focus:ring-ring"
                />
                <span className="font-medium text-foreground/90">Auto-refresh (5s)</span>
              </label>
            </div>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-5">
            <div className="rounded-lg border-2 border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Total Tasks</div>
              <div className="mt-1 text-3xl font-bold text-foreground">{stats.total}</div>
              <div className="mt-1 text-xs text-muted-foreground/80">All records</div>
            </div>
            <div className="rounded-lg border-2 border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md">
              <div className="text-xs font-semibold uppercase tracking-wide text-primary">Filtered</div>
              <div className="mt-1 text-3xl font-bold text-primary">{stats.filtered}</div>
              <div className="mt-1 text-xs text-muted-foreground/80">Current view</div>
            </div>
            <div className="rounded-lg border-2 border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md">
              <div className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Robots</div>
              <div className="mt-1 text-3xl font-bold text-indigo-700">{stats.uniqueRobots}</div>
              <div className="mt-1 text-xs text-muted-foreground/80">Active robots</div>
            </div>
            <div className="rounded-lg border-2 border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md">
              <div className="text-xs font-semibold uppercase tracking-wide text-green-600">Pick / Drop</div>
              <div className="mt-1 flex items-end gap-2">
                <div className="text-3xl font-bold text-green-700">{stats.uniquePickStations}</div>
                <div className="pb-1 text-lg text-muted-foreground">/</div>
                <div className="text-3xl font-bold text-green-700">{stats.uniqueDropStations}</div>
              </div>
              <div className="mt-1 text-xs text-muted-foreground/80">Unique stations</div>
            </div>
            <div className="rounded-lg border-2 border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Selected</div>
              <div className="mt-1 text-3xl font-bold text-foreground">{selectedRows.size}</div>
              <div className="mt-1 text-xs text-muted-foreground/80">Items selected</div>
            </div>
          </div>
        </div>

        <div className="mb-4 rounded-lg border border-border bg-card p-3 shadow-sm sm:p-4">
          <div className="mb-3 flex flex-wrap gap-3">
            <div className="min-w-0 flex-1">
              <div className="relative">
                <input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search task, pick/drop, robot, message..."
                  className="w-full rounded-lg border border-border px-4 py-2 pr-10 text-sm transition-all focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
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
              onChange={(event) => setStatusFilter(event.target.value)}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring sm:w-auto"
            >
              <option value="all">All Status</option>
              {uniqueStatus.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={dateRange.start}
              onChange={(event) => setDateRange({ ...dateRange, start: event.target.value })}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring sm:w-auto"
            />
            <input
              type="date"
              value={dateRange.end}
              onChange={(event) => setDateRange({ ...dateRange, end: event.target.value })}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring sm:w-auto"
            />

            <select
              value={pageSize}
              onChange={(event) => void loadProductionPage(1, Number(event.target.value))}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring sm:w-auto"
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
              <span className="text-sm font-medium text-muted-foreground">View:</span>
              <div className="flex overflow-hidden rounded-lg border border-border">
                <button
                  onClick={() => setViewMode("table")}
                  className={`px-4 py-2 text-sm font-medium transition-all ${viewMode === "table" ? "bg-primary text-primary-foreground" : "bg-card text-foreground/90 hover:bg-muted/30"}`}
                >
                  Table
                </button>
                <button
                  onClick={() => setViewMode("cards")}
                  className={`border-x border-border px-4 py-2 text-sm font-medium transition-all ${viewMode === "cards" ? "bg-primary text-primary-foreground" : "bg-card text-foreground/90 hover:bg-muted/30"}`}
                >
                  Cards
                </button>
                <button
                  onClick={() => setViewMode("timeline")}
                  className={`px-4 py-2 text-sm font-medium transition-all ${viewMode === "timeline" ? "bg-primary text-primary-foreground" : "bg-card text-foreground/90 hover:bg-muted/30"}`}
                >
                  Timeline
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedRows.size > 0 && (
                <button
                  onClick={() => setSelectedRows(new Set())}
                  className="px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
                >
                  Clear Selection ({selectedRows.size})
                </button>
              )}
              <button
                onClick={exportCSV}
                className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary/90"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Export {selectedRows.size > 0 ? `Selected (${selectedRows.size})` : "All"}
              </button>
            </div>
          </div>

          {viewMode === "table" && (
            <div className="mt-3 border-t border-border pt-3">
              <details className="text-sm">
                <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
                  Column Visibility
                </summary>
                <div className="mt-3 flex flex-wrap gap-4">
                  {Object.keys(visibleColumns).map((column) => (
                    <label key={column} className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={visibleColumns[column as keyof VisibleColumns]}
                        onChange={(event) =>
                          setVisibleColumns({
                            ...visibleColumns,
                            [column]: event.target.checked,
                          })
                        }
                        className="rounded border-border text-primary"
                      />
                      <span className="capitalize text-foreground/90">{column.replace("_", " ")}</span>
                    </label>
                  ))}
                </div>
              </details>
            </div>
          )}
        </div>

        {rows.length > 0 && (
          <div className="mb-4 rounded-lg border border-border bg-card px-4 py-3 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Column Names</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRODUCTION_COLUMN_NAMES.map((columnName) => (
                <span
                  key={columnName}
                  className="rounded border border-border bg-muted/40 px-2 py-1 font-mono text-xs text-foreground/90"
                >
                  {columnName}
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
          <div className="rounded-lg border-2 border-dashed border-border bg-card py-16 text-center">
            <svg className="mx-auto mb-4 h-16 w-16 text-muted-foreground/80" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
            </svg>
            <h3 className="mb-2 text-xl font-semibold text-foreground">No tasks found</h3>
            <p className="mb-4 text-muted-foreground">Try adjusting your filters or search terms</p>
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
              <div className="overflow-x-auto rounded-lg border bg-card shadow-sm">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted text-foreground">
                      <TableHead className="w-10 text-foreground">
                        <input
                          type="checkbox"
                          checked={selectedRows.size === processedRows.length && processedRows.length > 0}
                          onChange={selectAll}
                          className="rounded border-border"
                        />
                      </TableHead>
                      <TableHead className="w-10 text-foreground" />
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
                      {visibleColumns.pick_station && (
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
                      {visibleColumns.drop_station && (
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
                      {visibleColumns.robotName && (
                        <TableHead
                          className="cursor-pointer text-foreground transition-colors hover:bg-muted/80"
                          onClick={() => handleSort("robotName")}
                        >
                          <div className="flex items-center gap-2 font-semibold">
                            Robot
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
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {processedRows.map((row) => (
                      <React.Fragment key={row.id}>
                        <TableRow
                          className={`transition-all duration-200 ${getRowStyle(row.status)} ${selectedRows.has(row.id) ? "ring-2 ring-primary/60 ring-inset" : ""}`}
                        >
                          <TableCell>
                            <input
                              type="checkbox"
                              checked={selectedRows.has(row.id)}
                              onChange={() => toggleRowSelection(row.id)}
                              className="rounded border-border text-primary focus:ring-2 focus:ring-ring"
                            />
                          </TableCell>
                          <TableCell>
                            <button
                              onClick={() => toggleRowExpansion(row.id)}
                              className="p-1 text-muted-foreground transition-colors hover:text-primary"
                            >
                              {expandedRows.has(row.id) ? "▼" : "▶"}
                            </button>
                          </TableCell>
                          {visibleColumns.task_id && (
                            <TableCell className="font-mono text-sm font-medium text-foreground">
                              {highlightText(row.task_id)}
                            </TableCell>
                          )}
                          {visibleColumns.pick_station && (
                            <TableCell>
                              <span className="font-medium text-foreground/90">
                                {highlightText(row.pick_station ?? "UNKNOWN")}
                              </span>
                            </TableCell>
                          )}
                          {visibleColumns.drop_station && (
                            <TableCell>
                              <span className="font-medium text-foreground/90">
                                {highlightText(row.drop_station ?? "UNKNOWN")}
                              </span>
                            </TableCell>
                          )}
                          {visibleColumns.robotName && (
                            <TableCell>
                              <div className="font-medium text-foreground">{highlightText(row.robotName)}</div>
                            </TableCell>
                          )}
                          {visibleColumns.status && (
                            <TableCell>
                              <span className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${getStatusStyle(row.status)}`}>
                                {row.status}
                              </span>
                            </TableCell>
                          )}
                          {visibleColumns.message && (
                            <TableCell className="max-w-xs">
                              <div className="truncate text-foreground/90">
                                {row.message ?? <span className="italic text-muted-foreground/80">-</span>}
                              </div>
                            </TableCell>
                          )}
                          {visibleColumns.created_at && (
                            <TableCell className="text-sm">
                              <div className="font-medium text-foreground">
                                {new Date(row.created_at).toLocaleDateString()}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {new Date(row.created_at).toLocaleTimeString()}
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                        {expandedRows.has(row.id) && (
                          <tr>
                            <td colSpan={visibleColumnCount + 2} className="border-y border-border bg-muted/30 p-6">
                              <div className="space-y-4 text-sm">
                                <div className="mb-3 flex items-center gap-2 border-b border-border pb-2 text-base font-semibold text-foreground">
                                  Detailed Information
                                </div>
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                  <div className="rounded border border-border bg-card p-3">
                                    <strong className="text-xs uppercase tracking-wide text-muted-foreground">Task ID</strong>
                                    <div className="mt-1 font-mono text-foreground">{row.task_id}</div>
                                  </div>
                                  <div className="rounded border border-border bg-card p-3">
                                    <strong className="text-xs uppercase tracking-wide text-muted-foreground">Robot Details</strong>
                                    <div className="mt-1 font-medium text-foreground">{row.robotName}</div>
                                  </div>
                                  <div className="rounded border border-border bg-card p-3">
                                    <strong className="text-xs uppercase tracking-wide text-muted-foreground">Pick Station</strong>
                                    <div className="mt-1 font-medium text-foreground">{row.pick_station ?? "UNKNOWN"}</div>
                                  </div>
                                  <div className="rounded border border-border bg-card p-3">
                                    <strong className="text-xs uppercase tracking-wide text-muted-foreground">Drop Station</strong>
                                    <div className="mt-1 font-medium text-foreground">{row.drop_station ?? "UNKNOWN"}</div>
                                  </div>
                                  <div className="rounded border border-border bg-card p-3">
                                    <strong className="text-xs uppercase tracking-wide text-muted-foreground">Status</strong>
                                    <div className="mt-1">
                                      <span className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${getStatusStyle(row.status)}`}>
                                        {row.status}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                {row.message && (
                                  <div className="rounded border border-border bg-card p-3">
                                    <strong className="text-xs uppercase tracking-wide text-muted-foreground">Message</strong>
                                    <div className="mt-1 whitespace-pre-wrap text-foreground/90">{row.message}</div>
                                  </div>
                                )}
                                <div className="rounded border border-border bg-card p-3">
                                  <strong className="text-xs uppercase tracking-wide text-muted-foreground">Timestamp</strong>
                                  <div className="mt-1 font-mono text-sm text-foreground">
                                    {new Date(row.created_at).toLocaleString()}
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

            <div className="mt-6 flex flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
              <div className="text-sm text-muted-foreground">
                Showing <strong className="text-foreground">{processedRows.length}</strong> of{" "}
                <strong className="text-foreground">{total}</strong> items
                {selectedRows.size > 0 && (
                  <span className="ml-2">
                    • <strong className="text-primary">{selectedRows.size}</strong> selected
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => void loadProductionPage(1, pageSize)}
                  disabled={page === 1}
                  className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground/90 transition-all hover:bg-muted/30 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  First
                </button>
                <button
                  onClick={() => void loadProductionPage(Math.max(1, page - 1), pageSize)}
                  disabled={page === 1}
                  className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground/90 transition-all hover:bg-muted/30 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  ← Previous
                </button>
                <div className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
                  Page {page} of {totalPages}
                </div>
                <button
                  onClick={() => void loadProductionPage(Math.min(totalPages, page + 1), pageSize)}
                  disabled={page === totalPages}
                  className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground/90 transition-all hover:bg-muted/30 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next →
                </button>
                <button
                  onClick={() => void loadProductionPage(totalPages, pageSize)}
                  disabled={page === totalPages}
                  className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground/90 transition-all hover:bg-muted/30 disabled:cursor-not-allowed disabled:opacity-50"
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
