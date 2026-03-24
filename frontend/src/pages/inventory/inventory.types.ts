export type InventoryRow = {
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

/**
 * Lifecycle event returned from backend
 * Source: wms_action_logs table
 */
export type TaskLifecycleEvent = {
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

export type SortField = keyof InventoryRow | null;
export type SortDirection = "asc" | "desc";
export type ViewMode = "table" | "cards" | "timeline";
export type OperationMode = "test" | "production";

export type InventoryStats = {
    total: number;
    filtered: number;
    statusCounts: Record<string, number>;
    uniqueRobots: number;
    uniqueStations: number;
    uniquePickStations: number;
    uniqueDropStations: number;
};
