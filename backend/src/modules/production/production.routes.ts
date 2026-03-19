import { Router } from "express";
import {
  createProductionTaskHandler,
  executeProductionTaskHandler,
  fetchTaskTimeline,
  getProductionFmsHealthHandler,
  getProductionInventoryHandler,
  //getProductionMonitoringHandler,
  markProductionTaskAcceptedHandler,
  saveProductionResponseHandler,
} from "./production.controller";

const productionRouter = Router();

productionRouter.post("/tasks", createProductionTaskHandler);
productionRouter.post("/tasks/execute", executeProductionTaskHandler);
productionRouter.post("/tasks/accepted", markProductionTaskAcceptedHandler);
productionRouter.post("/response", saveProductionResponseHandler);
productionRouter.get("/inventory", getProductionInventoryHandler);
productionRouter.get("/health/fms", getProductionFmsHealthHandler);
//productionRouter.get("/monitoring", getProductionMonitoringHandler);
productionRouter.get("/tasks/:task_id/timeline",fetchTaskTimeline);

export default productionRouter;
