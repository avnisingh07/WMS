export interface ActiveTask {
  taskId: string;
  status: string;        // CREATED | IN_PROGRESS | COMPLETED | FAILED
  phase?: string;
  progress?: number;
  updatedAt?: string;
  isActive: boolean;
}

export interface FmsResponse {
  task_id: string;
  station: string;
  robotName: string;
  robotId: string;
  status: string;
  message?: string;
}
