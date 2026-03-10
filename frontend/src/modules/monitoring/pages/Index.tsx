import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { SummaryBar } from "../components/dashboard/SummaryBar";
import { TaskTimeline } from "../components/dashboard/TaskTimeline";
import { RobotPanel } from "../components/dashboard/RobotPanel";
import { PlannerPanel } from "../components/dashboard/PlannerPanel";
import { DiagnosticsPanel } from "../components/dashboard/DiagnosticsPanel";
import { mockTask } from "../data/mockData";
import { mapMonitoringSnapshotToTask } from "../data/monitoringMapper";
import { Activity } from "lucide-react";
import { fetchTestMonitoring } from "@/modules/test/api/test.api";
import { fetchProductionMonitoring } from "@/modules/production/api/production.api";

const Index = () => {
  const { pathname } = useLocation();
  const mode = useMemo<"test" | "production">(
    () => (pathname.includes("/production") ? "production" : "test"),
    [pathname]
  );

  const [task, setTask] = useState(mockTask);
  const [connection, setConnection] = useState<"CONNECTED" | "OFFLINE">(
    "CONNECTED"
  );
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const payload =
          mode === "production"
            ? await fetchProductionMonitoring()
            : await fetchTestMonitoring();
        const snapshot = payload?.data ?? payload;
        const mapped = mapMonitoringSnapshotToTask(snapshot, mode);

        if (!active) {
          return;
        }

        setTask(mapped);
        setConnection("CONNECTED");
        setLastUpdated(new Date());
      } catch {
        if (!active) {
          return;
        }
        setConnection("OFFLINE");
      }
    };

    load();
    const interval = window.setInterval(load, 3000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [mode]);

  return (
    <div className="bg-background px-3 py-4 sm:px-4 lg:px-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card/80 px-4 py-3 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-primary/10 p-2 text-primary">
              <Activity className="h-4 w-4" />
            </div>
            <h1 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
              WMS Task Monitor
            </h1>
            <span className="rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[10px] font-mono text-muted-foreground">
              {mode.toUpperCase()}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={
                connection === "CONNECTED"
                  ? "pulse-live rounded-full bg-emerald-500/10 px-3 py-1 text-[10px] font-mono text-status-executing ring-1 ring-emerald-500/30"
                  : "rounded-full bg-red-500/10 px-3 py-1 text-[10px] font-mono text-destructive ring-1 ring-red-500/30"
              }
            >
              {connection}
            </span>
            <span className="rounded-md border border-border bg-muted/40 px-2 py-1 text-[10px] font-mono text-muted-foreground">
              {lastUpdated.toLocaleTimeString("en-US", { hour12: false })}
            </span>
          </div>
        </div>

        <SummaryBar task={task} />

        <div className="grid flex-1 grid-cols-1 gap-3 lg:grid-cols-[1fr_340px]">
          <div className="flex flex-col gap-3">
            <TaskTimeline events={task.timeline} />
            <DiagnosticsPanel diagnostics={task.diagnostics} />
          </div>

          <div className="flex flex-col gap-3">
            <RobotPanel robot={task.robot} anomalies={task.anomalies} />
            <PlannerPanel planner={task.planner} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Index;
