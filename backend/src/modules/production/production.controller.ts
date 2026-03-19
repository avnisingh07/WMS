import { Request, Response } from "express";
import { wmsDbPool } from "../../shared/infrastructure/db";
import {
  createProductionTask,
  executeProductionTaskViaFms,
  getProductionFmsHealth,
  getProductionInventoryPage,
  //getProductionMonitoringSnapshot,
  markProductionTaskAccepted,
  validateAndSaveProductionResponse,
} from "./production.service";

export const createProductionTaskHandler = async (req: Request, res: Response) => {
  try {
    const task = await createProductionTask(req.body);
    res.status(201).json({ status: "created", task });
  } catch (err: any) {
    const statusCode = String(err.message || "").startsWith("Invalid production") ? 400 : 500;
    res.status(statusCode).json({ status: "error", message: err.message });
  }
};

export const executeProductionTaskHandler = async (req: Request, res: Response) => {
  try {
    const result = await executeProductionTaskViaFms(req.body);
    res.status(result.statusCode).json(result.body);
  } catch (err: any) {
    const invalidPayload = String(err.message || "").startsWith("Invalid production execute");
    res.status(err.status ?? (invalidPayload ? 400 : 500)).json({
      status: "error",
      message: err.message ?? "Failed to execute production task",
      details: err.details,
    });
  }
};

export const markProductionTaskAcceptedHandler = async (req: Request, res: Response) => {
  try {
    const { task_id } = req.body;
    await markProductionTaskAccepted(task_id);
    res.json({ status: "ok" });
  } catch (err: any) {
    const statusCode = err.message === "task_id required" ? 400 : 500;
    res.status(statusCode).json({ status: "error", message: err.message });
  }
};

export const getProductionFmsHealthHandler = async (_req: Request, res: Response) => {
  try {
    const result = await getProductionFmsHealth();
    res.status(result.statusCode).json(result.body);
  } catch {
    res.status(503).json({ status: "DOWN" });
  }
};

export const saveProductionResponseHandler = async (req: Request, res: Response) => {
  try {
    const response = await validateAndSaveProductionResponse(req.body.response);
    res.json({ status: "ok", message: "Response saved successfully", data: response });
  } catch (err: any) {
    const statusCode = String(err.message || "").startsWith("Missing required fields") ? 400 : 500;
    res.status(statusCode).json({ status: "error", message: err.message });
  }
};

export const getProductionInventoryHandler = async (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? Math.max(1, Number(req.query.limit)) : 25;
    const page = req.query.page ? Math.max(1, Number(req.query.page)) : 1;
    const { rows, total } = await getProductionInventoryPage(page, limit);
    res.json({ status: "ok", data: rows, total, page, pageSize: limit });
  } catch (err: any) {
    res.status(500).json({ status: "error", message: err.message });
  }
};

// export const getProductionMonitoringHandler = async (_req: Request, res: Response) => {
//   try {
//     const snapshot = await getProductionMonitoringSnapshot();
//     res.json({ status: "ok", data: snapshot });
//   } catch (err: any) {
//     res.status(500).json({ status: "error", message: err.message });
//   }
// };

export const fetchTaskTimeline = async (
  req: Request,
  res: Response
) => {
  const { task_id } = req.params;

  const result = await wmsDbPool.query(
    `
    SELECT
      action,
      status,
      source,
      message,
      robot_name,
      pick_station,
      drop_station,
      created_at,
      LAG(created_at) OVER (
        PARTITION BY task_id
        ORDER BY created_at
      ) AS previous_event
    FROM wms_action_logs
    WHERE task_id = $1
    ORDER BY created_at ASC
    `,
    [task_id]
  );

  res.json({
    success: true,
    data: result.rows
  });
};