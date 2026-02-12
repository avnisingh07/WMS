import { Router } from "express";
import { createTaskHandler, markTaskAcceptedHandler, saveResponse, getInventory } from "./task.controller";
import { getPgStatus } from "./db.controller"

const router = Router();

router.post("/tasks", createTaskHandler);
router.post("/tasks/accepted", markTaskAcceptedHandler);
router.post("/response", saveResponse);
router.get("/inventory", getInventory);
router.get("/status",getPgStatus);
// get req for inventory , use controller function created in task.controller
export default router;
