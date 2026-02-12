import express from "express";
import wmsRoutes from "./modules/tasks/task.routes";
import cors from "cors";
import compression from "compression";


const app = express();
app.use(compression());
app.use(cors(
{
    origin: ["http://10.74.77.26:8080","http://10.74.77.26:8081", "http://localhost:8080", "http://localhost:8081"],
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
}
));
app.use(express.json());
app.use("/api/wms", wmsRoutes);

export default app;
