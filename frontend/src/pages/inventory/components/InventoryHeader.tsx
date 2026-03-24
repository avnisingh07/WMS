import React from "react";
import type { InventoryStats, OperationMode } from "../inventory.types";

type InventoryHeaderProps = {
    operationMode: OperationMode;
    lockedMode: boolean;
    setOperationMode: (mode: OperationMode) => void;
    onRefresh: () => void;
    autoRefresh: boolean;
    setAutoRefresh: (value: boolean) => void;
    stats: InventoryStats;
    selectedCount: number;
};

export default function InventoryHeader({
    operationMode,
    lockedMode,
    setOperationMode,
    onRefresh,
    autoRefresh,
    setAutoRefresh,
    stats,
    selectedCount,
}: InventoryHeaderProps) {
    return (
        <div className="mb-6">
            <div className="mb-2 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-foreground">Inventory Dashboard</h1>
                    <p className="text-sm text-muted-foreground mt-2 flex items-center gap-2">
                        <span className="inline-block w-2 h-2 bg-green-500 rounded-full"></span>
                        Warehouse Management System - Real-time Task Tracking
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <button
                        onClick={onRefresh}
                        className="p-2 bg-card border-2 border-border text-foreground/90 rounded-lg hover:bg-muted/30 hover:border-border transition-all shadow-sm"
                        title="Refresh"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                            />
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
                    <span className="text-sm font-semibold text-muted-foreground">Mode:</span>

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
                    <div className="text-3xl font-bold mt-1 text-foreground">{selectedCount}</div>
                    <div className="text-xs text-muted-foreground/80 mt-1">Items selected</div>
                </div>
            </div>
        </div>
    );
}
