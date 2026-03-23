import { formatTimeOnly } from "../utils/date.utils";

export default function TaskDetails({ events = [] }: any) {
  return (
    <div className="space-y-2">
      {events.map((e: any, i: number) => (
        <div key={i} className="border p-3 rounded">
          <div className="flex justify-between">
            <span>{e.stage}</span>
            <span>{formatTimeOnly(e.created_at)}</span>
          </div>
          {e.message && (
            <div className="text-sm text-gray-500">{e.message}</div>
          )}
        </div>
      ))}
    </div>
  );
}