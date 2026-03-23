import { useState } from "react";
import { fetchLifecycle } from "../services/inventory.service";
import { condenseLifecycle } from "../utils/lifecycle.utils";

export const useTaskLifecycle = () => {
  const [data, setData] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});

  const load = async (taskId: string) => {
    setLoading((p) => ({ ...p, [taskId]: true }));

    try {
      const json = await fetchLifecycle(taskId);
      const events = json.data.sort(
        (a: any, b: any) =>
          new Date(a.created_at).getTime() -
          new Date(b.created_at).getTime()
      );

      setData((p) => ({
        ...p,
        [taskId]: condenseLifecycle(events),
      }));
    } finally {
      setLoading((p) => ({ ...p, [taskId]: false }));
    }
  };

  return { data, loading, load };
};