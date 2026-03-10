import { Router } from "express";
import {
  createProductionTaskHandler,
  executeProductionTaskHandler,
  getProductionFmsHealthHandler,
  getProductionInventoryHandler,
  getProductionMonitoringHandler,
  markProductionTaskAcceptedHandler,
  saveProductionFmsBackendLogHandler,
  saveProductionRobotBackendLogHandler,
  saveProductionResponseHandler,
} from "./production.controller";

const productionRouter = Router();

productionRouter.post("/tasks", createProductionTaskHandler);
productionRouter.post("/tasks/execute", executeProductionTaskHandler);
productionRouter.post("/tasks/accepted", markProductionTaskAcceptedHandler);
productionRouter.post("/response", saveProductionResponseHandler);
productionRouter.post("/robot/logs", saveProductionRobotBackendLogHandler);
productionRouter.post("/fms/logs", saveProductionFmsBackendLogHandler);
productionRouter.get("/inventory", getProductionInventoryHandler);
productionRouter.get("/health/fms", getProductionFmsHealthHandler);
productionRouter.get("/monitoring", getProductionMonitoringHandler);

export default productionRouter;
