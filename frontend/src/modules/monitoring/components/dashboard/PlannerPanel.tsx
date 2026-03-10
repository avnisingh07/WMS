import { PlannerData } from "../../data/mockData";
import { Route, MapPin, Spline, Timer } from "lucide-react";

interface Props {
  planner: PlannerData;
}

function Metric({ label, value, sub, icon: Icon }: { label: string; value: string; sub?: string; icon: any }) {
  return (
    <div className="flex items-start gap-2 py-2 border-b border-border/50 last:border-0">
      <Icon className="w-3.5 h-3.5 text-muted-foreground mt-0.5" />
      <div className="flex-1">
        <div className="data-label">{label}</div>
        <div className="data-value text-xs">{value}</div>
        {sub && <div className="text-[10px] text-muted-foreground">{sub}</div>}
      </div>
    </div>
  );
}

export function PlannerPanel({ planner }: Props) {
  const timeDiff = planner.estimatedTime - planner.actualTime;
  const timeDiffLabel = timeDiff >= 0 ? `${timeDiff}s ahead` : `${Math.abs(timeDiff)}s behind`;
  const timeDiffColor = timeDiff >= 0 ? "text-success" : "text-warning";
  const estimatedSafe = planner.estimatedTime > 0 ? planner.estimatedTime : 1;

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-title">Planner Insights</span>
      </div>
      <div className="panel-body">
        <Metric icon={Route} label="Path Length" value={`${planner.pathLength} m`} />
        <Metric icon={MapPin} label="Waypoints" value={`${planner.waypoints}`} sub={`${planner.interpolatedPoints} interpolated pts`} />
        <Metric icon={Spline} label="Interpolated" value={`${planner.interpolatedPoints} points`} />
        <Metric icon={Timer} label="Est vs Actual" value={`${planner.estimatedTime}s / ${planner.actualTime}s`} sub={timeDiffLabel} />

        {/* Progress bar */}
        <div className="mt-3">
          <div className="flex justify-between mb-1">
            <span className="data-label">Time Progress</span>
            <span className={`text-[10px] font-mono font-medium ${timeDiffColor}`}>{timeDiffLabel}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-secondary/70 ring-1 ring-border/70">
            <div
              className="h-full bg-primary rounded-full transition-all"
              style={{ width: `${Math.min(100, (planner.actualTime / estimatedSafe) * 100)}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
