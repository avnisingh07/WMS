const FMS_CANCEL_API_BASE = "http://10.74.77.26:8056/api/v1/transport";

type CancelTaskInput = {
  fmsTaskId: string;
  robotId: string;
  reason?: string;
};

export type CancelTaskResponse = {
  success?: boolean;
  message?: string;
  data?: unknown;
};

export const cancelFmsTask = async ({
  fmsTaskId,
  robotId,
  reason,
}: CancelTaskInput): Promise<CancelTaskResponse> => {
  const payload: Record<string, string> = { robotId };

  if (reason && reason.trim().length > 0) {
    payload.reason = reason.trim();
  }

  const res = await fetch(`${FMS_CANCEL_API_BASE}/${encodeURIComponent(fmsTaskId)}/cancel`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(await res.text());
  }

  return res.json();
};
