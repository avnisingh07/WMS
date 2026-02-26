import { Router } from "express";
import {
  createTaskHandler,
  markTaskAcceptedHandler,
  createProductionTaskHandler,
  executeTaskViaFmsHandler,
  getFmsHealthHandler,
  saveResponse,
  getInventory,
  getProductionInventory,
} from "./task.controller";

const router = Router();

router.post("/tasks", createTaskHandler);
router.post("/tasks/execute", executeTaskViaFmsHandler);
router.post("/tasks/production", createProductionTaskHandler);
router.post("/tasks/accepted", markTaskAcceptedHandler);
router.get("/health/fms", getFmsHealthHandler);
router.post("/response", saveResponse);
router.get("/inventory", getInventory);
router.get("/production/inventory", getProductionInventory);


// get req for inventory , use controller function created in task.controller
export default router;
