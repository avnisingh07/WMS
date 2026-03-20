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
  getLatestTransportSnapshotHandler,
  getTransportMonitoringHandler,
  getTransportRobotHandler,
  getTransportRobotsHandler,
  getTransportSnapshotsHandler,
  getTransportStatisticsHandler,
  getTransportTaskDetailHandler,
  getTransportTasksHandler,
  triggerTransportSyncHandler,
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

/* ── Transport monitoring routes ─────────────────────────────────────────── */
productionRouter.get("/transport/monitoring",          getTransportMonitoringHandler);
productionRouter.get("/transport/statistics",          getTransportStatisticsHandler);
productionRouter.get("/transport/tasks",               getTransportTasksHandler);
productionRouter.get("/transport/tasks/:task_id",      getTransportTaskDetailHandler);
productionRouter.get("/transport/snapshots",           getTransportSnapshotsHandler);
productionRouter.get("/transport/snapshots/latest",    getLatestTransportSnapshotHandler);
productionRouter.get("/transport/robots",              getTransportRobotsHandler);
productionRouter.get("/transport/robots/:robot_id",    getTransportRobotHandler);
productionRouter.post("/transport/sync",               triggerTransportSyncHandler);


export default productionRouter;
