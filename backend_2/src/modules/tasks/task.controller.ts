import { Request, Response } from "express";
import { createTask } from "./task.service";
import { updateTaskStatus } from "./task.repository";
import { createActionLog } from "../logs/log.repository";

export async function createTaskHandler(req: Request, res: Response) {
  try {
    const { task_id, action, target, priority, source } = req.body;

    const task = await createTask({
      task_id,
      action,
      target,
      priority,
      source,
    });

    res.status(201).json({
      status: "created",
      task,
    });
  } catch (err: any) {
    res.status(400).json({
      status: "error",
      message: err.message,
    });
  }
}

export async function markTaskAcceptedHandler(req: Request, res: Response) {
  try {
    const { task_id } = req.body;

    if (!task_id) {
      res.status(400).json({ message: "task_id required" });
      return;
    }

    await updateTaskStatus(task_id, "ACCEPTED");

    await createActionLog({
      task_id,
      action: "MOVE",
      station_name: "UNKNOWN",
      status: "ACCEPTED",
      source: "FMS",
      message: "Task accepted by FMS",
    });

    res.json({ status: "ok" });
  } catch (err) {
    res.status(500).json({ message: "Failed to update task status" });
  }
}
