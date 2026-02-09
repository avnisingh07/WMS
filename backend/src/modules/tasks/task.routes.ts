import { Router } from "express";
import { createTaskHandler, markTaskAcceptedHandler, saveResponse } from "./task.controller";

const router = Router();

router.post("/tasks", createTaskHandler);
router.post("/tasks/accepted", markTaskAcceptedHandler);
router.post("/response", saveResponse);
export default router;
