import { Pool } from "pg";
import { config } from "dotenv";

config();

export const wmsDbPool = new Pool({
  host: process.env.HOST || "localhost",
  port: process.env.PORT ? Number(process.env.PORT) : 5432,
  user: "wms_user",
  password: process.env.DB_PASSWORD ,
  database: "wms_db",
});
