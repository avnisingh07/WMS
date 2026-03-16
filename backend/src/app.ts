import express from "express";
//import testRouter from "./modules/test/test.routes";
import productionRouter from "./modules/production/production.routes";
import { applyHttpMiddleware } from "./shared/middleware/http.middleware";

const app = express();

applyHttpMiddleware(app);

//app.use("/api/test", testRouter);
app.use("/api/production", productionRouter);

// Backward-compatible route namespace for existing test clients.
//app.use("/api/wms", testRouter);

export default app;
