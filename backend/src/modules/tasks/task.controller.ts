import { Request, response, Response } from "express";
import { createTask } from "./task.service";
import { updateTaskStatus } from "./task.repository";
import { createActionLog } from "../logs/log.repository";
import { saveResponseToDB, fetchAllResponses } from "../../models/response.model";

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
    const limitParam = req.query.limit as string | undefined;
    const pageParam = req.query.page as string | undefined;

    const limit = limitParam ? Math.max(1, parseInt(limitParam, 10)) : 100;
    const page = pageParam ? Math.max(1, parseInt(pageParam, 10)) : 1;
    const offset = (page - 1) * limit;

    const { rows, total } = await fetchAllResponses({ limit, offset });

    res.json({ status: "ok", data: rows, total, page, pageSize: limit });
  } catch (err: any) {
    console.error("Failed to fetch inventory:", err.message);
    res.status(500).json({ message: "Failed to fetch inventory", error: err.message });
  }
}


