import { request } from "node:http";
import { wmsDbPool } from "../config/db";


export interface FMSTask {
  task_id: string;
  station: string;
  robotName: string;
  robotId: string;
  status: string;
  message?: string;
}

/* -------------------- TABLE INIT (RUN ONCE AT STARTUP) -------------------- */

export const initWMSTable = async () => {
  try {
    // Drop existing table if it exists (for fresh start)
    // const dropQuery = `DROP TABLE IF EXISTS wms_tasks CASCADE;`;
    // await wmsDbPool.query(dropQuery);
    // console.log("Dropped existing wms_tasks table");

    // Create new table with all required columns
    // NOTE: Removed UNIQUE constraint from task_id to allow appending multiple records for the same task
    const createQuery = `
      CREATE TABLE IF NOT EXISTS wms_tasks (
        id SERIAL PRIMARY KEY,
        task_id VARCHAR(255) NOT NULL,
        station VARCHAR(255) NOT NULL,
        robot_name VARCHAR(255) NOT NULL,
        robot_id VARCHAR(255) NOT NULL,
        status VARCHAR(100) NOT NULL,
        message TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `;

    await wmsDbPool.query(createQuery);
    console.log("wms_tasks table created successfully");

    // Create index on task_id for faster lookups
    await wmsDbPool.query(`CREATE INDEX IF NOT EXISTS idx_task_id ON wms_tasks(task_id);`);
    console.log("Index on task_id created");
  } catch (err: any) {
    console.error("Error initializing WMS table:", err.message);
    throw err;
  }
};

/* -------------------- SAVE / APPEND TASK -------------------- */

export const saveResponseToDB = async (task: FMSTask) => {
  try {
    console.log("=== SAVING TO DB ===");
    console.log("Input task object:", task);

    // Changed from UPSERT to simple INSERT to append new records
    // This allows multiple records for the same task_id instead of overwriting
    const query = `
      INSERT INTO wms_tasks 
        (task_id, station, robot_name, robot_id, status, message)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *;
    `;

    const values = [
      task.task_id,
      task.station,
      task.robotName,
      task.robotId,
      task.status,
      task.message ?? null
    ];

    console.log("Query values:", values);
    console.log("Executing query...");

    const result = await wmsDbPool.query(query, values);

    console.log("DB insert success!");
    console.log("Rows affected:", result.rowCount);
    console.log("Returned data:", result.rows[0]);
    return result.rows[0];
  } catch (err: any) {
    console.error("=== ERROR IN saveResponseToDB ===");
    console.error("Error message:", err.message);
    console.error("Error code:", err.code);
    console.error("Error details:", err);
    throw err;
  }
};

/* -------------------- Fetch All Responses -------------------- */
export const fetchAllResponses = async (opts?: { limit?: number; offset?: number }) => {
  try {
    const limit = opts?.limit ?? 100;
    const offset = opts?.offset ?? 0;

    const query = `
      SELECT id, task_id, station, robot_name as "robotName", robot_id as "robotId", status, message, created_at, updated_at
      FROM wms_tasks
      ORDER BY created_at DESC
      LIMIT $1
      OFFSET $2;
    `;

    const [dataRes, countRes] = await Promise.all([
      wmsDbPool.query(query, [limit, offset]),
      wmsDbPool.query(`SELECT COUNT(*)::int AS total FROM wms_tasks;`),
    ]);

    const rows = dataRes.rows;
    const total = countRes.rows[0]?.total ?? 0;

    return { rows, total };
  } catch (err: any) {
    console.error("Error fetching responses:", err.message);
    throw err;
  }
};

export const fetchResponsePagination = async (page: number, limit: number) => {
  const offset = (page - 1) * limit;
  const query = `
      SELECT id, task_id, station, robot_name as "robotName", robot_id as "robotId", status, message, created_at, updated_at
      FROM wms_tasks
      ORDER BY created_at DESC
      LIMIT $1
      OFFSET $2;
    `;
  try {
     const [dataRes, countRes] = await Promise.all([
      wmsDbPool.query(query, [limit, offset]),
      wmsDbPool.query(`SELECT COUNT(*)::int AS total FROM wms_tasks;`),
    ]);

    const rows = dataRes.rows;
    const total = countRes.rows[0]?.total ?? 0;
     return { rows, total };
  } catch (err: any) {
    console.error("Error fetching responses:", err.message);
    throw err;
  }
};


// database initialization for production (with more robust error handling and logging) 

/* -------------------- PRODUCTION TABLE INIT -------------------- */

export const initWMSProdTable = async () => {
  try {
    const createQuery = `
      CREATE TABLE IF NOT EXISTS wms_production_tasks (
        id SERIAL PRIMARY KEY,
        task_id VARCHAR(255) NOT NULL,
        pick_station VARCHAR(255) NOT NULL,
        drop_station VARCHAR(255) NOT NULL,
        priority INTEGER NOT NULL DEFAULT 1,
        robot_name VARCHAR(255) NOT NULL,
        robot_id VARCHAR(255) NOT NULL,
        status VARCHAR(100) NOT NULL,
        message TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `;

    await wmsDbPool.query(createQuery);
    await wmsDbPool.query(`ALTER TABLE wms_production_tasks ADD COLUMN IF NOT EXISTS priority INTEGER NOT NULL DEFAULT 1;`);
    await wmsDbPool.query(`ALTER TABLE wms_production_tasks ALTER COLUMN robot_name SET DEFAULT 'UNKNOWN';`);
    await wmsDbPool.query(`ALTER TABLE wms_production_tasks ALTER COLUMN robot_id SET DEFAULT 'UNKNOWN';`);

    await wmsDbPool.query(`
      CREATE INDEX IF NOT EXISTS idx_wms_prod_task_id 
      ON wms_production_tasks(task_id);
    `);

    console.log("wms_production_tasks table initialized successfully");
  } catch (err: any) {
    console.error("Error initializing production table:", err.message);
    throw err;
  }
};

export const saveProductionResponseToDB = async (task: {
  task_id: string;
  pickStation: string;
  dropStation: string;
  robotName: string;
  robotId: string;
  status: string;
  message?: string;
}) => {
  try {
    const query = `
      INSERT INTO wms_production_tasks
        (task_id, pick_station, drop_station, robot_name, robot_id, status, message)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *;
    `;

    const values = [
      task.task_id,
      task.pickStation,
      task.dropStation,
      task.robotName,
      task.robotId,
      task.status,
      task.message ?? null,
    ];

    const result = await wmsDbPool.query(query, values);
    return result.rows[0];
  } catch (err: any) {
    console.error("Error saving production response:", err.message);
    throw err;
  }
};

export const fetchProductionResponses = async (
  page: number,
  limit: number
) => {
  const offset = (page - 1) * limit;

  const query = `
    SELECT
      id,
      task_id,
      pick_station || ' → ' || drop_station AS station,
      robot_name as "robotName",
      robot_id as "robotId",
      status,
      message,
      created_at
    FROM wms_production_tasks
    ORDER BY created_at DESC
    LIMIT $1 OFFSET $2;
  `;

  const [dataRes, countRes] = await Promise.all([
    wmsDbPool.query(query, [limit, offset]),
    wmsDbPool.query(`SELECT COUNT(*)::int AS total FROM wms_production_tasks;`)
  ]);

  return {
    rows: dataRes.rows,
    total: countRes.rows[0]?.total ?? 0,
  };
};

export async function fetchProductionPagination(page: number, limit: number) {
  const offset = (page - 1) * limit;

  const rows = await wmsDbPool.query(
    `
    SELECT 
      id,
      task_id,
      pick_station || ' → ' || drop_station AS station,
      robot_name AS "robotName",
      robot_id AS "robotId",
      status,
      message,
      created_at
    FROM wms_production_tasks
    ORDER BY created_at DESC
    LIMIT $1 OFFSET $2
    `,
    [limit, offset]
  );

  const totalResult = await wmsDbPool.query(
    `SELECT COUNT(*)::int AS total FROM wms_production_tasks;`
  );

  return {
    rows: rows.rows,
    total: totalResult.rows[0]?.total ?? 0,
  };
}
