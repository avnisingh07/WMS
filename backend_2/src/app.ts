import * as express from "express";
import wmsRoutes from "./modules/tasks/task.routes";

const app = express();

app.use(express.json());
app.use("/api/wms", wmsRoutes);

export default app;
