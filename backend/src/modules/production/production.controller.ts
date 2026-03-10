import { Request, Response } from "express";
import {
  createProductionTask,
  executeProductionTaskViaFms,
  getProductionFmsHealth,
  getProductionInventoryPage,
  getProductionMonitoringSnapshot,
  markProductionTaskAccepted,
  validateAndSaveProductionFmsBackendLog,
  validateAndSaveProductionRobotBackendLog,
  validateAndSaveProductionResponse,
} from "./production.service";

const isLogValidationError = (message: string) =>
  message.includes("Missing required field") ||
  message.includes("Request body must be a JSON object");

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

export const saveProductionRobotBackendLogHandler = async (
  req: Request,
  res: Response
) => {
  try {
    const data = await validateAndSaveProductionRobotBackendLog(req.body);
    res.status(201).json({
      status: "ok",
      message: "Production robot backend log saved successfully",
      data,
    });
  } catch (err: any) {
    const message =
      err?.message ?? "Failed to save production robot backend log";
    res
      .status(isLogValidationError(message) ? 400 : 500)
      .json({ status: "error", message });
  }
};

export const saveProductionFmsBackendLogHandler = async (
  req: Request,
  res: Response
) => {
  try {
    const data = await validateAndSaveProductionFmsBackendLog(req.body);
    res.status(201).json({
      status: "ok",
      message: "Production FMS backend log saved successfully",
      data,
    });
  } catch (err: any) {
    const message =
      err?.message ?? "Failed to save production FMS backend log";
    res
      .status(isLogValidationError(message) ? 400 : 500)
      .json({ status: "error", message });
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

export const getProductionMonitoringHandler = async (_req: Request, res: Response) => {
  try {
    const snapshot = await getProductionMonitoringSnapshot();
    res.json({ status: "ok", data: snapshot });
  } catch (err: any) {
    res.status(500).json({ status: "error", message: err.message });
  }
};
