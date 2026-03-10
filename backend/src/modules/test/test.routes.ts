import { Router } from "express";
import {
  createTestTaskHandler,
  executeTestTaskHandler,
  getTestFmsHealthHandler,
  getTestInventoryHandler,
  getTestMonitoringHandler,
  markTestTaskAcceptedHandler,
  saveTestFmsBackendLogHandler,
  saveTestRobotBackendLogHandler,
  saveTestResponseHandler,
} from "./test.controller";

const testRouter = Router();

testRouter.post("/tasks", createTestTaskHandler);
testRouter.post("/tasks/execute", executeTestTaskHandler);
testRouter.post("/tasks/accepted", markTestTaskAcceptedHandler);
testRouter.post("/response", saveTestResponseHandler);
testRouter.post("/robot/logs", saveTestRobotBackendLogHandler);
testRouter.post("/fms/logs", saveTestFmsBackendLogHandler);
testRouter.get("/inventory", getTestInventoryHandler);
testRouter.get("/health/fms", getTestFmsHealthHandler);
testRouter.get("/monitoring", getTestMonitoringHandler);

export default testRouter;
