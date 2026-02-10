import * as express from "express";
import wmsRoutes from "./modules/tasks/task.routes";
import * as cors from "cors";

const app = express();
app.use(cors(
{
    origin: ["http://localhost:8080","http://localhost:8081"],
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
}
));
app.use(express.json());
app.use("/api/wms", wmsRoutes);

export default app;
