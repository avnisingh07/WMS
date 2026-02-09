import { Router } from "express";
import { createTaskHandler, markTaskAcceptedHandler } from "./task.controller";

const router = Router();

router.post("/tasks", createTaskHandler);
router.post("/tasks/accepted", markTaskAcceptedHandler);


export default router;
