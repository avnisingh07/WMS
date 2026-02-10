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
      <div className="flex items-center gap-6 px-4 py-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Hash className="w-3.5 h-3.5 text-muted-foreground" />
          <div>
            <div className="data-label">Task ID</div>
            <div className="data-value">{task.taskId}</div>
          </div>
        </div>

        <div className="w-px h-8 bg-border" />

        <div className="flex items-center gap-2">
          <Bot className="w-3.5 h-3.5 text-muted-foreground" />
          <div>
            <div className="data-label">Robot ID</div>
            <div className="data-value">{task.robotId}</div>
          </div>
        </div>

        <div className="w-px h-8 bg-border" />

        <div>
          <div className="data-label">State</div>
          <span className={`status-badge ${stateClass[task.currentState]}`}>
            {task.currentState === "EXECUTING" && (
              <span className="w-1.5 h-1.5 rounded-full bg-status-executing mr-1.5 animate-pulse" />
            )}
            {task.currentState}
          </span>
        </div>

        <div className="w-px h-8 bg-border" />

        <div className="flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-muted-foreground" />
          <div>
            <div className="data-label">Elapsed</div>
            <div className="data-value">{formatElapsed(task.elapsedTime)}</div>
          </div>
        </div>

        <div className="w-px h-8 bg-border" />

        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-muted-foreground" />
          <div>
            <div className="data-label">Result</div>
            <div className="data-value">{task.result}</div>
          </div>
        </div>

        {/* Elevated abort reason */}
        {isAborted && task.abortReason && (
          <>
            <div className="w-px h-8 bg-border" />
            <div className="flex items-center gap-2 anomaly-critical">
              <AlertOctagon className="w-4 h-4 shrink-0" />
              <div>
                <div className="data-label text-destructive">Abort Reason</div>
                <div className="text-xs font-mono-data font-semibold">{task.abortReason}</div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
