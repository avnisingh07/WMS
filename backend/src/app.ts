import express from "express";
import productionRouter from "./modules/production/production.routes";
import { applyHttpMiddleware } from "./shared/middleware/http.middleware";

const app = express();

applyHttpMiddleware(app);

app.use("/api/production", productionRouter);

export default app;
