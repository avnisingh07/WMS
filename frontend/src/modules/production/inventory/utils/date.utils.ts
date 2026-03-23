export const normalizeTimestamp = (value?: string | null): Date | null => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const formatTimeOnly = (value?: string | null) => {
  const d = normalizeTimestamp(value);
  return d
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "—";
};

export const formatDateOnly = (value?: string | null) => {
  const d = normalizeTimestamp(value);
  return d
    ? d.toLocaleDateString([], { day: "2-digit", month: "short" })
    : "—";
};

export const timeAgo = (value?: string | null) => {
  const d = normalizeTimestamp(value);
  if (!d) return "—";
  const diff = Date.now() - d.getTime();
  if (diff < 60000) return `${Math.floor(diff / 1000)}s ago`;
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  return `${Math.floor(diff / 3600000)}h ago`;
};