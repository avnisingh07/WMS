import { TaskData, TaskState } from "../../data/mockData";
import { Clock, Bot, Hash, CheckCircle2, AlertOctagon } from "lucide-react";

const stateClass: Record<TaskState, string> = {
  CREATED: "status-created",
  DISPATCHED: "status-dispatched",
  EXECUTING: "status-executing",
  COMPLETED: "status-completed",
  ABORTED: "status-aborted",
};

function formatElapsed(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

interface Props {
  task: TaskData;
}

export function SummaryBar({ task }: Props) {
  const isAborted = task.currentState === "ABORTED";

  return (
    <div className="panel">
      <div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
          <div className="mb-1 flex items-center gap-2">
            <Hash className="h-3.5 w-3.5 text-muted-foreground" />
            <div className="data-label">Task ID</div>
          </div>
          <div className="data-value">{task.taskId}</div>
        </div>

        <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
          <div className="mb-1 flex items-center gap-2">
            <Bot className="h-3.5 w-3.5 text-muted-foreground" />
            <div className="data-label">Robot ID</div>
          </div>
          <div className="data-value">{task.robotId}</div>
        </div>

        <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
          <div className="data-label">State</div>
          <span className={`status-badge ${stateClass[task.currentState]}`}>
            {task.currentState === "EXECUTING" && (
              <span className="w-1.5 h-1.5 rounded-full bg-status-executing mr-1.5 animate-pulse" />
            )}
            {task.currentState}
          </span>
        </div>

        <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
          <div className="mb-1 flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <div className="data-label">Elapsed</div>
          </div>
          <div className="data-value">{formatElapsed(task.elapsedTime)}</div>
        </div>

        <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
          <div className="mb-1 flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground" />
            <div className="data-label">Result</div>
          </div>
          <div className="data-value">{task.result}</div>
        </div>

        {isAborted && task.abortReason && (
            <div className="anomaly-critical flex items-center gap-2 px-3 py-2">
              <AlertOctagon className="w-4 h-4 shrink-0" />
              <div>
                <div className="data-label text-destructive">Abort Reason</div>
                <div className="text-xs font-mono-data font-semibold">{task.abortReason}</div>
              </div>
            </div>
        )}
      </div>
    </div>
  );
}
