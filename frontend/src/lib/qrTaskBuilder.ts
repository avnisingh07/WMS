type WMSTaskPayload = {
  task_id: string;
  action: string;
  target: {
    stationId: string;
  };
  priority: number;
};

type ParsedQRPayload = {
  cmd?: string;
  stationId?: string;
  priority?: number;
};

const STATION_ID_PATTERN = /^ST\d+$/i;

const tryParseAsJson = (value: string): ParsedQRPayload | null => {
  try {
    return JSON.parse(value) as ParsedQRPayload;
  } catch {
    return null;
  }
};

const tryParseAsObjectLiteral = (value: string): ParsedQRPayload | null => {
  const trimmed = value.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) {
    return null;
  }

  const normalized = trimmed
    .replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":')
    .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, '"$1"')
    .replace(/,\s*([}\]])/g, "$1");

  return tryParseAsJson(normalized);
};

const parseQrPayload = (qrData: string): ParsedQRPayload | null => {
  const trimmed = qrData.trim();
  if (!trimmed) return null;

  if (STATION_ID_PATTERN.test(trimmed)) {
    return {
      cmd: "MOVE",
      stationId: trimmed.toUpperCase(),
      priority: 1,
    };
  }

  return tryParseAsJson(trimmed) ?? tryParseAsObjectLiteral(trimmed);
};

export function buildTaskFromQR(qrData: string): WMSTaskPayload | null {
  const parsed = parseQrPayload(qrData);
  if (!parsed || parsed.cmd !== "MOVE" || !parsed.stationId) {
    return null;
  }

  return {
    task_id: `T-${Date.now()}`,
    action: "MOVE",
    target: {
      stationId: parsed.stationId,
    },
    priority: parsed.priority ?? 1,
  };
}
