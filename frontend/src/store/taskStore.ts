import { create } from "zustand";
import { persist } from "zustand/middleware";
import { fetchTransportTaskDetail } from "@/modules/production/api/production.api";

let taskPoller: any = null;
let cancelPoller: any = null;

export type ActiveTask = {
  taskId?: string | null;
  status?: string | null;
  phase?: string | null;
  progress?: number | null;
  updatedAt?: string | null;
  isActive?: boolean;
};

export type FmsResponse = {
  task_id: string;
  station: string;
  robotName: string;
  robotId: string;
  status: string;
  message?: string;
};

type CancelVerification = {
  state: "idle" | "checking" | "confirmed" | "failed";
  status?: string | null;
  updatedAt?: string | null;
  message?: string | null;
};

interface WMSState {
  pickStation: string | null;
  dropStation: string | null;

  activeTask: ActiveTask | null;
  lastFmsResponse: FmsResponse | null;
  lastFmsTaskId: string | null;
  cancelVerification: CancelVerification;

  actionStatus: "idle" | "sending" | "sent" | "error";
  cancelStatus: "idle" | "sending" | "sent" | "error";

  setPickStation: (s: string | null) => void;
  setDropStation: (s: string | null) => void;
  setActiveTask: (t: ActiveTask | null) => void;
  setLastFmsResponse: (r: FmsResponse | null) => void;
  setLastFmsTaskId: (id: string | null) => void;
  setCancelVerification: (c: CancelVerification) => void;
  setActionStatus: (s: any) => void;
  setCancelStatus: (s: any) => void;

  startTaskMonitoring: (taskId: string) => void;
  startCancelVerification: (taskId: string) => void;

  resetTask: () => void;
}

export const useTaskStore = create<WMSState>()(
  persist(
    (set, get) => ({
      pickStation: null,
      dropStation: null,

      activeTask: null,
      lastFmsResponse: null,
      lastFmsTaskId: null,
      cancelVerification: { state: "idle" },

      actionStatus: "idle",
      cancelStatus: "idle",

      setPickStation: (s) => set({ pickStation: s }),
      setDropStation: (s) => set({ dropStation: s }),
      setActiveTask: (t) => set({ activeTask: t }),
      setLastFmsResponse: (r) => set({ lastFmsResponse: r }),
      setLastFmsTaskId: (id) => set({ lastFmsTaskId: id }),
      setCancelVerification: (c) => set({ cancelVerification: c }),
      setActionStatus: (s) => set({ actionStatus: s }),
      setCancelStatus: (s) => set({ cancelStatus: s }),

      startTaskMonitoring: (taskId) => {
        if (!taskId) return;
        if (taskPoller) clearInterval(taskPoller);

        const poll = async () => {
          try {
            const detail = await fetchTransportTaskDetail(taskId);
            const status = detail?.status ?? null;
            const isActive = !["CANCELLED","FAILED","COMPLETED","STOPPED"].includes((status || "").toUpperCase());

            set({
              activeTask: {
                taskId,
                status,
                phase: detail?.current_phase ?? null,
                progress: detail?.progress ?? null,
                updatedAt: detail?.updated_at ?? null,
                isActive,
              },
            });

            if (!isActive && taskPoller) {
              clearInterval(taskPoller);
              taskPoller = null;
            }
          } catch {}
        };

        poll();
        taskPoller = setInterval(poll, 2000);
      },

      startCancelVerification: (taskId) => {
        if (!taskId) return;
        if (cancelPoller) clearInterval(cancelPoller);

        let attempts = 0;

        const poll = async () => {
          attempts++;
          try {
            const detail = await fetchTransportTaskDetail(taskId);
            const status = detail?.status ?? null;

            if (["CANCELLED","FAILED","STOPPED"].includes((status || "").toUpperCase())) {
              set({ cancelVerification: { state: "confirmed", status } });
              clearInterval(cancelPoller);
              return;
            }

            set({ cancelVerification: { state: "checking", status } });

            if (attempts > 15) {
              set({ cancelVerification: { state: "failed", status } });
              clearInterval(cancelPoller);
            }
          } catch {}
        };

        set({ cancelVerification: { state: "checking" } });
        poll();
        cancelPoller = setInterval(poll, 2000);
      },

      resetTask: () => {
        if (taskPoller) clearInterval(taskPoller);
        if (cancelPoller) clearInterval(cancelPoller);

        set({
          activeTask: null,
          lastFmsResponse: null,
          lastFmsTaskId: null,
          cancelVerification: { state: "idle" },
          actionStatus: "idle",
          cancelStatus: "idle",
        });
      },
    }),
    {
      name: "wms-task-store",
      onRehydrateStorage: () => (state) => {
        if (state?.lastFmsTaskId) {
          state.startTaskMonitoring(state.lastFmsTaskId);
        }
      },
    }
  )
);