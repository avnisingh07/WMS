import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ActiveTask, FmsResponse } from "@/types/tasks";

type CancelVerification = {
  state: "idle" | "checking" | "confirmed" | "failed";
  status?: string | null;
  updatedAt?: string | null;
  message?: string | null;
};

interface WMSState {
  // Stations
  pickStation: string | null;
  dropStation: string | null;

  // Task lifecycle
  activeTask: ActiveTask | null;
  lastFmsResponse: FmsResponse | null;
  lastFmsTaskId: string | null;

  // Cancel tracking
  cancelVerification: CancelVerification;

  // Actions
  setPickStation: (station: string | null) => void;
  setDropStation: (station: string | null) => void;

  setActiveTask: (task: ActiveTask | null) => void;
  setLastFmsResponse: (res: FmsResponse | null) => void;
  setLastFmsTaskId: (id: string | null) => void;

  setCancelVerification: (state: CancelVerification) => void;

  resetTask: () => void;
}

export const useTaskStore = create<WMSState>()(
  persist(
    (set) => ({
      pickStation: null,
      dropStation: null,

      activeTask: null,
      lastFmsResponse: null,
      lastFmsTaskId: null,

      cancelVerification: { state: "idle" },

      setPickStation: (station) => set({ pickStation: station }),
      setDropStation: (station) => set({ dropStation: station }),

      setActiveTask: (task) => set({ activeTask: task }),
      setLastFmsResponse: (res) => set({ lastFmsResponse: res }),
      setLastFmsTaskId: (id) => set({ lastFmsTaskId: id }),

      setCancelVerification: (state) => set({ cancelVerification: state }),

      resetTask: () =>
        set({
          activeTask: null,
          lastFmsResponse: null,
          lastFmsTaskId: null,
          cancelVerification: { state: "idle" },
        }),
    }),
    {
      name: "wms-production-store",
    }
  )
);