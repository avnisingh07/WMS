import { useCallback, useState } from "react";
import type { TaskLifecycleEvent } from "../pages/inventory/inventory.types";
import { condenseLifecycle, normalizeTimestamp } from "../pages/inventory/inventory.utils";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://10.74.77.26:8000";

export default function useInventoryLifecycle() {
    const [taskLifecycle, setTaskLifecycle] = useState<Record<string, TaskLifecycleEvent[]>>({});
    const [timelineLoading, setTimelineLoading] = useState<Record<string, boolean>>({});

    const fetchTaskLifecycle = useCallback(async (taskId: string) => {
        try {
            setTimelineLoading((prev) => ({
                ...prev,
                [taskId]: true,
            }));

            const res = await fetch(`${API_BASE}/api/production/tasks/${taskId}/timeline`);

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

            setTaskLifecycle((prev) => ({
                ...prev,
                [taskId]: condensed,
            }));
        } catch (err) {
            console.error("Lifecycle fetch failed:", taskId, err);
        } finally {
            setTimelineLoading((prev) => ({
                ...prev,
                [taskId]: false,
            }));
        }
    }, []);

    return {
        taskLifecycle,
        timelineLoading,
        fetchTaskLifecycle,
    };
}
