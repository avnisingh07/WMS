export type InventoryRow = {
  id: number;
  task_id: string;
  fms_task_id?: string | null;
  pick_station?: string;
  drop_station?: string;
  robotId?: string | null;
  robotName: string;
  status: string;
  message?: string;
  created_at: string;
};

export type TaskLifecycleEvent = {
  action: string;
  status: string;
  source: string;
  message?: string;
  robot_name?: string;
  pick_station?: string;
  drop_station?: string;
  created_at: string;
  previous_event?: string | null;
};

export type OperationMode = "test" | "production";