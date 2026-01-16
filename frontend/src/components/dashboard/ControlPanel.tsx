import { Play, Square, RotateCcw, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ControlPanelProps {
  isScanning: boolean;
  onStart: () => void;
  onStop: () => void;
  onReset: () => void;
}

export const ControlPanel = ({ isScanning, onStart, onStop, onReset }: ControlPanelProps) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold uppercase tracking-wider">Control Panel</h2>
        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground">
          <Settings className="h-4 w-4" />
        </Button>
      </div>

      <div className="rounded-lg border border-border bg-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row">
          <Button
            onClick={onStart}
            disabled={isScanning}
            className={cn(
              "control-btn flex-1 gap-2 border",
              !isScanning && "control-btn-start"
            )}
            variant="outline"
          >
            <Play className="h-5 w-5" />
            Start Scanning
          </Button>

          <Button
            onClick={onStop}
            disabled={!isScanning}
            className={cn(
              "control-btn flex-1 gap-2 border",
              isScanning && "control-btn-stop"
            )}
            variant="outline"
          >
            <Square className="h-5 w-5" />
            Stop
          </Button>

          <Button
            onClick={onReset}
            variant="outline"
            className="control-btn gap-2 border border-border text-muted-foreground hover:border-warning hover:text-warning"
          >
            <RotateCcw className="h-5 w-5" />
            Reset
          </Button>
        </div>

        {/* Status indicator bar */}
        <div className="mt-6 flex items-center gap-3">
          <div
            className={cn(
              "h-1 flex-1 rounded-full transition-all duration-500",
              isScanning
                ? "bg-gradient-to-r from-success via-primary to-success animate-pulse"
                : "bg-muted"
            )}
          />
          <span className="font-mono text-xs uppercase text-muted-foreground">
            {isScanning ? "Active" : "Idle"}
          </span>
        </div>
      </div>
    </div>
  );
};
