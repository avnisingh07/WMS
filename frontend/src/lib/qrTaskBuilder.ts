import { WMSTaskPayload } from "@/lib/api";

export function buildTaskFromQR(qrData: string): WMSTaskPayload | null {
  try {
    const parsed = JSON.parse(qrData);

    switch (parsed.cmd) {
      case "MOVE":
        if (!parsed.stationId) return null;

        return {
          task_id: `T-${Date.now()}`,
          action: "MOVE",
          target: {
            stationId: parsed.stationId
          },
          priority: parsed.priority ?? 1,
        };

      default:
        return null;
    }
  } catch {
    return null;
  }
}

