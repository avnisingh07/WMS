import { Router } from "express";
import {
  createTaskHandler,
  markTaskAcceptedHandler,
  createProductionTaskHandler,
  saveResponse,
  getInventory,
} from "./task.controller";

const router = Router();

router.post("/tasks", createTaskHandler);
router.post("/tasks/production", createProductionTaskHandler);
router.post("/tasks/accepted", markTaskAcceptedHandler);
router.post("/response", saveResponse);
router.get("/inventory", getInventory);
// get req for inventory , use controller function created in task.controller
export default router;
