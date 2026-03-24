import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ActiveTask, FmsResponse } from "@/types/tasks";

interface WMSState {
  // Stations (Production only)
  pickStation: string | null;
  dropStation: string | null;

  // Task lifecycle
  activeTask: ActiveTask | null;
  lastFmsResponse: FmsResponse | null;

  // Actions
  setPickStation: (station: string) => void;
  setDropStation: (station: string) => void;

  setActiveTask: (task: ActiveTask | null) => void;
  setLastFmsResponse: (res: FmsResponse | null) => void;

  resetTask: () => void;
}

export const useWMSStore = create<WMSState>()(
  persist(
    (set) => ({
      pickStation: null,
      dropStation: null,

      activeTask: null,
      lastFmsResponse: null,

      setPickStation: (station) => set({ pickStation: station }),
      setDropStation: (station) => set({ dropStation: station }),

      setActiveTask: (task) => set({ activeTask: task }),
      setLastFmsResponse: (res) => set({ lastFmsResponse: res }),

      resetTask: () =>
        set({
          activeTask: null,
          lastFmsResponse: null,
        }),
    }),
    {
      name: "wms-production-store", // localStorage key
    }
  )
);