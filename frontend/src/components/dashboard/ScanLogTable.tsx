import { FileText, QrCode, Barcode, Send, Clock } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type LogType =
  | "QR"
  | "BARCODE"
  | "DISPATCH";

export interface ScanEntry {
  id: string;
  timestamp: Date;
  type: LogType;
  data: string;
}


interface ScanLogTableProps {
  scans: ScanEntry[];
}

export const ScanLogTable = ({ scans }: ScanLogTableProps) => {
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FileText className="h-5 w-5 text-primary" />
          <h2 className="font-semibold uppercase tracking-wider">Scan Log</h2>
        </div>
        <span className="font-mono text-xs text-muted-foreground">
          {scans.length} entries
        </span>
      </div>

      <div className="rounded-lg border border-border bg-card">
        <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="font-mono text-xs uppercase text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Clock className="h-3 w-3" />
                  Timestamp
                </div>
              </TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted-foreground">
                Type
              </TableHead>
              <TableHead className="font-mono text-xs uppercase text-muted-foreground">
                Decoded Data
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {scans.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="py-8 text-center text-muted-foreground"
                >
                  No scans recorded. Start scanning to see results.
                </TableCell>
              </TableRow>
            ) : (
              scans.map((scan, index) => (
                <TableRow
                  key={scan.id}
                  className={cn(
                    "transition-colors hover:bg-secondary/50",
                    index === 0 && "animate-fade-in bg-primary/5"
                  )}
                >
                  <TableCell className="font-mono text-sm text-muted-foreground">
                    {formatTime(scan.timestamp)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={cn(
                        "gap-1 font-mono text-xs",
                        scan.type === "QR" && "border-primary/50 text-primary",
                        scan.type === "BARCODE" && "border-warning/50 text-warning",
                        scan.type === "DISPATCH" && "border-success/50 text-success"
                      )}
                    >
                      {scan.type === "QR" && <QrCode className="h-3 w-3" />}
                      {scan.type === "BARCODE" && <Barcode className="h-3 w-3" />}
                      {scan.type === "DISPATCH" && <Send className="h-3 w-3" />}
                      {scan.type}
                    </Badge>

                  </TableCell>
                  <TableCell className="max-w-[180px] truncate font-mono text-sm sm:max-w-xs">
                    {scan.data}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        </div>
      </div>
    </div>
  );
};
