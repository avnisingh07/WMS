import { TimelineEvent, LayerSource, LAYER_AUTHORITY } from "../../data/mockData";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const layerClass: Record<LayerSource, string> = {
  WMS: "layer-wms",
  FMS: "layer-fms",
  ROBOT: "layer-robot",
};

const layerDotColor: Record<LayerSource, string> = {
  WMS: "bg-layer-wms",
  FMS: "bg-layer-fms",
  ROBOT: "bg-layer-robot",
};

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit", fractionalSecondDigits: 3 } as any);
}

function formatDuration(ms: number | null) {
  if (ms === null) return "—";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

interface Props {
  events: TimelineEvent[];
}

export function TaskTimeline({ events }: Props) {
  const reportedEvents = events.filter(e => e.reported);

  return (
    <div className="panel min-w-0 flex-1">
      <div className="panel-header">
        <span className="panel-title">Task Timeline</span>
        <span className="rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[10px] font-mono text-muted-foreground">
          {reportedEvents.length} events
        </span>
      </div>
      <div className="panel-body overflow-auto max-h-[420px]">
        <TooltipProvider>
          <div className="relative">
            <div className="absolute left-[7px] top-2 bottom-2 w-px bg-border" />

            <div className="space-y-1">
              {reportedEvents.map((event) => (
                <div key={event.id} className="group relative flex items-start gap-3 rounded-md py-1.5 pl-6 transition-colors hover:bg-accent/40">
                  <div className={`absolute left-[3px] top-[10px] w-[9px] h-[9px] rounded-full border-2 border-card ${layerDotColor[event.source]}`} />

                  <div className="flex-1 min-w-0 grid grid-cols-[auto_1fr_auto] gap-x-3 items-start">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className={`layer-badge ${layerClass[event.source]} shrink-0 cursor-help`}>{event.source}</span>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="text-xs">
                        <span className="font-semibold">{event.source}</span>: {LAYER_AUTHORITY[event.source]}
                      </TooltipContent>
                    </Tooltip>

                    <div className="min-w-0">
                      <div className="font-mono text-xs text-foreground font-medium">{event.state}</div>
                      {event.detail && (
                        <div className="text-[11px] text-muted-foreground truncate">{event.detail}</div>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono text-[11px] text-data-dim">{formatTime(event.timestamp)}</div>
                      <div className="font-mono text-[10px] text-muted-foreground">
                        Δ {formatDuration(event.duration)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </TooltipProvider>
      </div>
    </div>
  );
}
