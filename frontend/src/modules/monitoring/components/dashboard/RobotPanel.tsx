import { RobotState, AnomalyAlert } from "../../data/mockData";
import { Navigation, Crosshair, Gauge, Target, Server, AlertTriangle } from "lucide-react";

interface Props {
  robot: RobotState;
  anomalies?: AnomalyAlert[];
}

function DataRow({ label, value, icon: Icon, unavailable }: { label: string; value: string; icon?: any; unavailable?: boolean }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
      <div className="flex items-center gap-2">
        {Icon && <Icon className="w-3 h-3 text-muted-foreground" />}
        <span className="data-label">{label}</span>
      </div>
      {unavailable ? (
        <span className="data-unavailable text-xs">N/A – telemetry not enabled</span>
      ) : (
        <span className="data-value text-xs">{value}</span>
      )}
    </div>
  );
}

export function RobotPanel({ robot, anomalies = [] }: Props) {
  const poseUnavailable = !robot.poseAvailable;

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-title">Live Robot State</span>
        <span className="pulse-live rounded-full bg-emerald-500/10 px-3 py-1 text-[10px] font-mono text-status-executing ring-1 ring-emerald-500/30">
          LIVE
        </span>
      </div>
      <div className="panel-body">
        <DataRow icon={Navigation} label="Nav State" value={robot.navigationState} />
        <DataRow icon={Crosshair} label="Pose X" value={`${robot.pose.x?.toFixed(2)} m`} unavailable={poseUnavailable || robot.pose.x === null} />
        <DataRow icon={Crosshair} label="Pose Y" value={`${robot.pose.y?.toFixed(2)} m`} unavailable={poseUnavailable || robot.pose.y === null} />
        <DataRow icon={Crosshair} label="Yaw" value={`${robot.pose.yaw?.toFixed(2)} rad`} unavailable={poseUnavailable || robot.pose.yaw === null} />
        <DataRow icon={Gauge} label="Speed" value={`${robot.speed.toFixed(2)} m/s`} />
        <DataRow icon={Target} label="Dist to Goal" value={`${robot.distanceToGoal.toFixed(1)} m`} />
        <DataRow icon={Server} label="Action Server" value={robot.actionServerStatus} />

        {/* Anomaly alerts */}
        {anomalies.length > 0 && (
          <div className="mt-3 space-y-1.5">
            {anomalies.map((a) => (
              <div key={a.id} className={a.severity === 'critical' ? 'anomaly-critical' : 'anomaly-warning'}>
                <div className="flex items-center gap-1.5">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>{a.message}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
