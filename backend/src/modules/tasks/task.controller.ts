import { Request, Response } from "express";
import { createTask } from "./task.service";
import { updateTaskStatus } from "./task.repository";
import { createActionLog } from "../logs/log.repository";
import { saveResponseToDB, fetchResponsePagination } from "../../models/response.model";

const FMS_API_BASE = process.env.FMS_API_URL || "http://localhost:8056";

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
    const { task_id, action, target, priority } = req.body;
    const pickStationId = target?.pickStationId;
    const dropStationId = target?.dropStationId;

    if (!task_id || !action || !pickStationId || !dropStationId) {
      res.status(400).json({
        status: "error",
        message: "Invalid production payload: task_id, action, pickStationId, dropStationId are required",
      });
      return;
    }

    const payload = {
      task_id,
      action: "PICK_DROP",
      pickStationId,
      dropStationId,
      priority: priority ?? 1
    };

    const fmsResponse = await fetch(`${FMS_API_BASE}/api/v1/fleet/tasks`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const responseText = await fmsResponse.text();
    let responseBody: unknown = responseText;

    try {
      responseBody = JSON.parse(responseText);
    } catch {
      // keep text body when response is not JSON
    }

    if (!fmsResponse.ok) {
      res.status(fmsResponse.status).json({
        status: "error",
        message: "FMS rejected production task",
        details: responseBody,
      });
      return;
    }

    await createActionLog({
      task_id,
      action,
      station_name: `${pickStationId} -> ${dropStationId}`,
      status: "CREATED",
      source: "MANUAL",
      message: "Production task forwarded to FMS",
    });

    res.status(201).json({
      status: "created",
      task: payload,
      fms: responseBody,
    });
  } catch (err: any) {
    res.status(500).json({
      status: "error",
      message: err.message || "Failed to create production task",
    });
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

