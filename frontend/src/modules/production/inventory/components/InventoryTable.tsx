import TaskDetails from "./TaskDetails";

export default function InventoryTable({
  rows,
  lifecycle,
}: any) {
  return (
    <table className="w-full border">
      <thead>
        <tr>
          <th>Task</th>
          <th>Status</th>
        </tr>
      </thead>

      <tbody>
        {rows.map((r: any) => (
          <>
            <tr key={r.id}>
              <td>{r.task_id}</td>
              <td>{r.status}</td>
            </tr>

            <tr>
              <td colSpan={2}>
                <TaskDetails events={lifecycle.data[r.task_id]} />
              </td>
            </tr>
          </>
        ))}
      </tbody>
    </table>
  );
}