import type { InventoryRow, TaskLifecycleEvent } from "./inventory.types";

export const DEFAULT_CANCEL_ROBOT_ID = "2";

const ROBOT_NAME_OVERRIDES: Record<string, string> = {
    "2": "stacker",
    "1222": "turtlebot",
};

export const applyRobotNameOverride = (row: InventoryRow): InventoryRow => {
    const robotId = row.robotId ? String(row.robotId).trim() : "";
    const override = robotId ? ROBOT_NAME_OVERRIDES[robotId] : undefined;

    if (!override || row.robotName === override) {
        return row;
    }

    return { ...row, robotName: override };
};

export const normalizeTimestamp = (value?: string | null): Date | null => {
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

export const formatDateOnly = (value?: string | null) => {
    const date = normalizeTimestamp(value);
    if (!date) return "—";
    return date.toLocaleDateString(undefined, {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

export const formatTimeOnly = (value?: string | null) => {
    const date = normalizeTimestamp(value);
    if (!date) return "—";
    return date.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
    });
};

export const formatDateTime = (value?: string | null) => {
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

export const timeAgo = (value?: string | null) => {
    const date = normalizeTimestamp(value);
    if (!date) return "—";
    const delta = Date.now() - date.getTime();
    if (delta < 60_000) return `${Math.max(1, Math.floor(delta / 1000))}s ago`;
    if (delta < 3_600_000) return `${Math.floor(delta / 60_000)}m ago`;
    if (delta < 86_400_000) return `${Math.floor(delta / 3_600_000)}h ago`;
    return `${Math.floor(delta / 86_400_000)}d ago`;
};

export const formatDuration = (ms?: number | null) => {
    if (!ms && ms !== 0) return "—";
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
    if (ms < 3_600_000) return `${Math.floor(ms / 60_000)}m ${Math.floor((ms % 60_000) / 1000)}s`;
    return `${Math.floor(ms / 3_600_000)}h ${Math.floor((ms % 3_600_000) / 60_000)}m`;
};

export const getDateKey = (value?: string | null) => {
    const date = normalizeTimestamp(value);
    if (!date) return "unknown";
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
};

export const getLifecycleStageKey = (event: TaskLifecycleEvent) => {
    const raw = (event.status || event.action || "").toUpperCase().trim();
    return raw || "UPDATE";
};

export const formatLifecycleStage = (key: string) => {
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

export const condenseLifecycle = (events: TaskLifecycleEvent[]) => {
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

export const getStatusStyle = (status: string) => {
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

export const getRowStyle = (status: string) => {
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

export const getStatusDotClass = (status: string) => {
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

export const isTerminalTaskStatus = (status?: string | null) => {
    const normalized = (status ?? "").toUpperCase().trim();
    return ["CANCELLED", "CANCELED", "COMPLETED", "FAILED", "ABORTED", "STOPPED"].includes(normalized);
};
