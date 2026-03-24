import React from "react";
import type { InventoryRow, OperationMode } from "../inventory.types";
import { formatDateTime, getRowStyle, getStatusStyle, timeAgo } from "../inventory.utils";

type InventoryCardViewProps = {
    rows: InventoryRow[];
    selectedRows: Set<number>;
    toggleRowSelection: (id: number) => void;
    highlightText: (text: string) => React.ReactNode;
    operationMode: OperationMode;
};

export default function InventoryCardView({
    rows,
    selectedRows,
    toggleRowSelection,
    highlightText,
    operationMode,
}: InventoryCardViewProps) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rows.map((r) => (
                <div
                    key={r.id}
                    className={`border rounded-lg p-4 transition-all duration-200 hover:shadow-lg ${
                        selectedRows.has(r.id) ? "ring-2 ring-primary/60 border-primary/60" : "border-border"
                    } ${getRowStyle(r.status)} shadow-sm bg-card`}
                >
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
}
