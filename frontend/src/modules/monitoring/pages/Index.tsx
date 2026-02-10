import { SummaryBar } from "../components/dashboard/SummaryBar";
import { TaskTimeline } from "../components/dashboard/TaskTimeline";
import { RobotPanel } from "../components/dashboard/RobotPanel";
import { PlannerPanel } from "../components/dashboard/PlannerPanel";
import { DiagnosticsPanel } from "../components/dashboard/DiagnosticsPanel";
import { mockTask } from "../data/mockData";
import { Activity } from "lucide-react";

const Index = () => {
  return (
    <div className="min-h-screen bg-background p-4 flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-primary" />
          <h1 className="text-sm font-semibold text-foreground tracking-tight">WMS Task Monitor</h1>
          <span className="text-[10px] font-mono text-muted-foreground ml-2">v2.1.0</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="pulse-live text-[10px] font-mono text-status-executing pl-3">CONNECTED</span>
          <span className="text-[10px] font-mono text-muted-foreground">
            {new Date().toLocaleTimeString("en-US", { hour12: false })}
          </span>
        </div>
      </div>

      {/* Summary Bar */}
      <SummaryBar task={mockTask} />

      {/* Main Content Grid */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-3">
        {/* Left Column */}
        <div className="flex flex-col gap-3">
          <TaskTimeline events={mockTask.timeline} />
          <DiagnosticsPanel diagnostics={mockTask.diagnostics} />
        </div>

        {/* Right Column */}
        <div className="flex flex-col gap-3">
          <RobotPanel robot={mockTask.robot} anomalies={mockTask.anomalies} />
          <PlannerPanel planner={mockTask.planner} />
        </div>
      </div>
    </div>
  );
};

export default Index;
