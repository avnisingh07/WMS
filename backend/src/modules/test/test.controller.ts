import { Request, Response } from "express";
import {
  createTestTask,
  executeTestTaskViaFms,
  getTestFmsHealth,
  getTestInventoryPage,
  getTestMonitoringSnapshot,
  markTestTaskAccepted,
  validateAndSaveTestFmsBackendLog,
  validateAndSaveTestRobotBackendLog,
  validateAndSaveTestResponse,
} from "./test.service";

const isLogValidationError = (message: string) =>
  message.includes("Missing required field") ||
  message.includes("Request body must be a JSON object");

export const createTestTaskHandler = async (req: Request, res: Response) => {
  try {
    const task = await createTestTask(req.body);
    res.status(201).json({ status: "created", task });
  } catch (err: any) {
    res.status(400).json({ status: "error", message: err.message });
  }
};

export const executeTestTaskHandler = async (req: Request, res: Response) => {
  try {
    const result = await executeTestTaskViaFms(req.body);
    res.status(result.statusCode).json(result.body);
  } catch (err: any) {
    res.status(err.status ?? 500).json({
      status: "error",
      message: err.message ?? "Failed to execute test task",
      details: err.details,
    });
  }
};

export const markTestTaskAcceptedHandler = async (req: Request, res: Response) => {
  try {
    const { task_id } = req.body;
    await markTestTaskAccepted(task_id);
    res.json({ status: "ok" });
  } catch (err: any) {
    const statusCode = err.message === "task_id required" ? 400 : 500;
    res.status(statusCode).json({ status: "error", message: err.message });
  }
};

export const getTestFmsHealthHandler = async (_req: Request, res: Response) => {
  try {
    const result = await getTestFmsHealth();
    res.status(result.statusCode).json(result.body);
  } catch {
    res.status(503).json({ status: "DOWN" });
  }
};

export const saveTestResponseHandler = async (req: Request, res: Response) => {
  try {
    const response = await validateAndSaveTestResponse(req.body.response);
    res.json({ status: "ok", message: "Response saved successfully", data: response });
  } catch (err: any) {
    const statusCode = String(err.message || "").startsWith("Missing required fields") ? 400 : 500;
    res.status(statusCode).json({ status: "error", message: err.message });
  }
};

export const saveTestRobotBackendLogHandler = async (
  req: Request,
  res: Response
) => {
  try {
    const data = await validateAndSaveTestRobotBackendLog(req.body);
    res.status(201).json({
      status: "ok",
      message: "Test robot backend log saved successfully",
      data,
    });
  } catch (err: any) {
    const message = err?.message ?? "Failed to save test robot backend log";
    res
      .status(isLogValidationError(message) ? 400 : 500)
      .json({ status: "error", message });
  }
};

export const saveTestFmsBackendLogHandler = async (
  req: Request,
  res: Response
) => {
  try {
    const data = await validateAndSaveTestFmsBackendLog(req.body);
    res.status(201).json({
      status: "ok",
      message: "Test FMS backend log saved successfully",
      data,
    });
  } catch (err: any) {
    const message = err?.message ?? "Failed to save test FMS backend log";
    res
      .status(isLogValidationError(message) ? 400 : 500)
      .json({ status: "error", message });
  }
};

export const getTestInventoryHandler = async (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? Math.max(1, Number(req.query.limit)) : 25;
    const page = req.query.page ? Math.max(1, Number(req.query.page)) : 1;
    const { rows, total } = await getTestInventoryPage(page, limit);
    res.json({ status: "ok", data: rows, total, page, pageSize: limit });
  } catch (err: any) {
    res.status(500).json({ status: "error", message: err.message });
  }
};

export const getTestMonitoringHandler = async (_req: Request, res: Response) => {
  try {
    const snapshot = await getTestMonitoringSnapshot();
    res.json({ status: "ok", data: snapshot });
  } catch (err: any) {
    res.status(500).json({ status: "error", message: err.message });
  }
};
