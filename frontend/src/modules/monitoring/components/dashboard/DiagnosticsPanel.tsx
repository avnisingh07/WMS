import { DiagnosticEntry } from "../../data/mockData";
import { AlertTriangle, AlertCircle, Info } from "lucide-react";

interface Props {
  diagnostics: DiagnosticEntry[];
}

const levelConfig = {
  error: { icon: AlertCircle, className: "text-destructive", bgClass: "bg-destructive/10 border-destructive/20" },
  warning: { icon: AlertTriangle, className: "text-warning", bgClass: "bg-warning/10 border-warning/20" },
  info: { icon: Info, className: "text-data-dim", bgClass: "bg-secondary border-border" },
};

const layerClass = {
  WMS: "layer-wms",
  FMS: "layer-fms",
  ROBOT: "layer-robot",
};

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function DiagnosticsPanel({ diagnostics }: Props) {
  const sorted = [...diagnostics].sort((a, b) => {
    const order = { error: 0, warning: 1, info: 2 };
    return order[a.level] - order[b.level];
  });

  const warnings = diagnostics.filter(d => d.level === "warning").length;
  const errors = diagnostics.filter(d => d.level === "error").length;

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-title">Errors & Diagnostics</span>
        <div className="flex items-center gap-2">
          {errors > 0 && (
            <span className="rounded-full border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-[10px] font-mono font-semibold text-destructive">
              {errors} ERR
            </span>
          )}
          {warnings > 0 && (
            <span className="rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[10px] font-mono font-semibold text-warning">
              {warnings} WARN
            </span>
          )}
        </div>
      </div>
      <div className="panel-body space-y-1.5 max-h-[280px] overflow-auto">
        {sorted.map((entry, i) => {
          const config = levelConfig[entry.level];
          const Icon = config.icon;
          return (
            <div
              key={i}
              className={`flex items-start gap-2 rounded-md border p-2 ${config.bgClass}`}
            >
              <Icon className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${config.className}`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className={`layer-badge ${layerClass[entry.source]}`}>{entry.source}</span>
                  <span className="font-mono text-[10px] text-data-dim">{formatTime(entry.timestamp)}</span>
                </div>
                <div className="text-[11px] text-foreground leading-tight">{entry.message}</div>
              </div>
            </div>
          );
        })}
        {diagnostics.length === 0 && (
          <div className="text-center py-4 text-muted-foreground text-xs">No diagnostics</div>
        )}
      </div>
    </div>
  );
}
