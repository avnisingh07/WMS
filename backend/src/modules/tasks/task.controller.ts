import { Request, Response } from "express";
import { createTask } from "./task.service";
import { updateTaskStatus } from "./task.repository";
import { createActionLog } from "../logs/log.repository";
import { saveResponseToDB, fetchResponsePagination } from "../../models/response.model";
import { wmsDbPool } from "../../config/db";

const FMS_API_BASE = process.env.FMS_API_URL || "http://localhost:8056";

const tryParseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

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

export async function createProductionTaskHandler(req: Request, res: Response) {
  try {
    const { task_id, target, priority } = req.body;

    const pickStationId = target?.pickStationId;
    const dropStationId = target?.dropStationId;

    if (!task_id || !pickStationId || !dropStationId) {
      return res.status(400).json({
        status: "error",
        message: "task_id, pickStationId and dropStationId required",
      });
    }

    await wmsDbPool.query(
      `
      INSERT INTO wms_production_tasks
      (task_id, pick_station, drop_station, priority, status, created_at)
      VALUES ($1, $2, $3, $4, $5, NOW())
      `,
      [
        task_id,
        pickStationId,
        dropStationId,
        priority ?? 1,
        "CREATED",
      ]
    );

    await createActionLog({
      task_id,
      action: "PICK_DROP",
      station_name: `${pickStationId} -> ${dropStationId}`,
      status: "CREATED",
      source: "MANUAL",
      message: "Production task created",
    });

    return res.status(201).json({ status: "created" });
  } catch (err: any) {
    return res.status(500).json({
      status: "error",
      message: err.message,
    });
  }
}
export async function executeTaskViaFmsHandler(req: Request, res: Response) {
  try {
    const { task_id, action, target, priority } = req.body;

    if (!task_id || !action || !target?.stationId) {
      res.status(400).json({
        status: "error",
        message: "Invalid task payload: task_id, action and target.stationId are required",
      });
      return;
    }

    const payload = {
      task_id,
      action,
      target: {
        stationId: target.stationId,
      },
      priority: priority ?? 1,
    };

    const fmsResponse = await fetch(`${FMS_API_BASE}/api/v1/wms/execute_task`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const responseText = await fmsResponse.text();
    const responseBody = tryParseJson(responseText);

    if (!fmsResponse.ok) {
      res.status(fmsResponse.status).json({
        status: "error",
        message: "FMS rejected task",
        details: responseBody,
      });
      return;
    }

    res.status(fmsResponse.status).json(responseBody);
  } catch (err: any) {
    res.status(500).json({
      status: "error",
      message: err.message || "Failed to execute task via FMS",
    });
  }
}

export async function getFmsHealthHandler(req: Request, res: Response) {
  try {
    const fmsResponse = await fetch(`${FMS_API_BASE}/api/v1/health`);
    const responseText = await fmsResponse.text();
    const responseBody = tryParseJson(responseText);

    res.status(fmsResponse.status).json(responseBody);
  } catch {
    res.status(503).json({ status: "DOWN" });
  }
}

export async function saveResponse(req: Request, res: Response) {
  try {
    console.log("\n=== SAVE RESPONSE ENDPOINT HIT ===");
    console.log("Full request body:", req.body);

    const data = req.body.response;
    console.log("Extracted response data:", data);

    if (!data) {
      console.error("ERROR: No response data provided");
      return res.status(400).json({ message: "No response data provided" });
    }

    // Validate required fields
    const requiredFields = ['task_id', 'station', 'robotName', 'robotId', 'status'];
    const missingFields = requiredFields.filter(field => !data[field]);

    if (missingFields.length > 0) {
      console.error("ERROR: Missing required fields:", missingFields);
      console.error("Received data:", data);
      return res.status(400).json({
        message: `Missing required fields: ${missingFields.join(', ')}`,
        received: data
      });
    }

    console.log("All validations passed, saving to DB...");
    const response = await saveResponseToDB(data);
    console.log("Save successful, returning response");

    res.json({
      status: "ok",
      message: "Response saved successfully",
      data: response
    });
  } catch (err: any) {
    console.error("\n=== ERROR IN SAVE RESPONSE ===");
    console.error("Error message:", err.message);
    console.error("Error stack:", err.stack);
    res.status(500).json({
      message: "Failed to save response to DB",
      error: err.message,
      details: err.code
    });
  }
}
// write controller function that uses the resp.model function that fetched the response data

export async function getInventory(req: Request, res: Response) {
  try {
    // Default to 25 records per page for optimal network performance
    const limit = req.query.limit ? Math.min(Number(req.query.limit)) : 25;
    const page = req.query.page ? Math.max(1, Number(req.query.page)) : 1;

    const { rows, total } = await fetchResponsePagination(page, limit);

    res.json({ status: "ok", data: rows, total, page, pageSize: limit });
  } catch (err: any) {
    console.error("Failed to fetch inventory:", err.message);
    res.status(500).json({ message: "Failed to fetch inventory", error: err.message });
  }
}

export const getProductionInventory = async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.max(1, Number(req.query.limit ?? 25));
    const offset = (page - 1) * limit;

    const dataRes = await wmsDbPool.query(
      `
      SELECT 
        id,
        task_id,
        pick_station || ' → ' || drop_station AS station,
        robot_name AS "robotName",
        robot_id AS "robotId",
        status,
        message,
        created_at
      FROM wms_production_tasks
      ORDER BY created_at DESC
      LIMIT $1 OFFSET $2
      `,
      [limit, offset]
    );

    const totalRes = await wmsDbPool.query(
      `SELECT COUNT(*)::int AS total FROM wms_production_tasks`
    );

    res.json({
      status: "ok",
      data: dataRes.rows,
      total: totalRes.rows[0]?.total ?? 0,
      page,
      pageSize: limit,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};
