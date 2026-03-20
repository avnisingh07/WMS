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
  getLatestTransportSnapshot,
  getTransportMonitoring,
  getTransportRobot,
  getTransportRobots,
  getTransportSnapshots,
  getTransportStatistics,
  getTransportTaskDetail,
  getTransportTasks,
  syncTransportData,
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

/* =========================================================================
   GET /production/transport/monitoring
   Full dashboard summary — status breakdown, phase failures,
   robot stats, recent failures, latest snapshot. All from local DB.
========================================================================= */
 
export const getTransportMonitoringHandler = async (
  _req: Request,
  res: Response
) => {
  try {
    const data = await getTransportMonitoring();
    res.json({ status: "ok", data });
  } catch (err: any) {
    res.status(500).json({ status: "error", message: err.message });
  }
};
 
/* =========================================================================
   GET /production/transport/tasks
   Query params: page, limit, status, robot_id
========================================================================= */
 
export const getTransportTasksHandler = async (
  req: Request,
  res: Response
) => {
  try {
    const page     = Math.max(1, Number(req.query.page     ?? 1));
    const limit    = Math.max(1, Number(req.query.limit    ?? 25));
    const status   = req.query.status   as string | undefined;
    const robot_id = req.query.robot_id as string | undefined;
 
    const { rows, total } = await getTransportTasks({ page, limit, status, robot_id });
 
    res.json({
      status: "ok",
      data: rows,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    });
  } catch (err: any) {
    res.status(500).json({ status: "error", message: err.message });
  }
};
 
/* =========================================================================
   GET /production/transport/tasks/:task_id
   Task row + all events from local DB.
========================================================================= */
 
export const getTransportTaskDetailHandler = async (
  req: Request,
  res: Response
) => {
  try {
    const taskParam = (req.params as { task_id?: string | string[] }).task_id;
    const task_id = Array.isArray(taskParam) ? taskParam[0] : taskParam;
    if (!task_id) {
      res.status(400).json({ status: "error", message: "task_id required" });
      return;
    }
    const data = await getTransportTaskDetail(task_id);
 
    if (!data) {
      res.status(404).json({ status: "error", message: "Task not found" });
      return;
    }
 
    res.json({ status: "ok", data });
  } catch (err: any) {
    res.status(500).json({ status: "error", message: err.message });
  }
};
 
/* =========================================================================
   GET /production/transport/snapshots
   Recent overview snapshots for trend charts.
   Query param: limit (default 48)
========================================================================= */
 
export const getTransportSnapshotsHandler = async (
  req: Request,
  res: Response
) => {
  try {
    const limit = Math.max(1, Number(req.query.limit ?? 48));
    const data  = await getTransportSnapshots(limit);
    res.json({ status: "ok", data });
  } catch (err: any) {
    res.status(500).json({ status: "error", message: err.message });
  }
};
 
/* =========================================================================
   GET /production/transport/snapshots/latest
========================================================================= */
 
export const getLatestTransportSnapshotHandler = async (
  _req: Request,
  res: Response
) => {
  try {
    const data = await getLatestTransportSnapshot();
    if (!data) {
      res.status(404).json({ status: "error", message: "No snapshots yet" });
      return;
    }
    res.json({ status: "ok", data });
  } catch (err: any) {
    res.status(500).json({ status: "error", message: err.message });
  }
};
 
/* =========================================================================
   GET /production/transport/robots
========================================================================= */
 
export const getTransportRobotsHandler = async (
  _req: Request,
  res: Response
) => {
  try {
    const data = await getTransportRobots();
    res.json({ status: "ok", data });
  } catch (err: any) {
    res.status(500).json({ status: "error", message: err.message });
  }
};
 
/* =========================================================================
   GET /production/transport/robots/:robot_id
========================================================================= */
 
export const getTransportRobotHandler = async (
  req: Request,
  res: Response
) => {
  try {
    const robotParam = (req.params as { robot_id?: string | string[] }).robot_id;
    const robot_id = Array.isArray(robotParam) ? robotParam[0] : robotParam;
    if (!robot_id) {
      res.status(400).json({ status: "error", message: "robot_id required" });
      return;
    }
    const data = await getTransportRobot(robot_id);
 
    if (!data) {
      res.status(404).json({ status: "error", message: "Robot not found" });
      return;
    }
 
    res.json({ status: "ok", data });
  } catch (err: any) {
    res.status(500).json({ status: "error", message: err.message });
  }
};
 
/* =========================================================================
   GET /production/transport/statistics
========================================================================= */
 
export const getTransportStatisticsHandler = async (
  _req: Request,
  res: Response
) => {
  try {
    const data = await getTransportStatistics();
    res.json({ status: "ok", data });
  } catch (err: any) {
    res.status(500).json({ status: "error", message: err.message });
  }
};
 
/* =========================================================================
   POST /production/transport/sync
   Manually trigger a full sync. Useful for forcing a refresh from the UI.
========================================================================= */
 
export const triggerTransportSyncHandler = async (
  _req: Request,
  res: Response
) => {
  try {
    await syncTransportData();
    res.json({ status: "ok", message: "Transport sync completed" });
  } catch (err: any) {
    res.status(500).json({ status: "error", message: err.message });
  }
};
 
