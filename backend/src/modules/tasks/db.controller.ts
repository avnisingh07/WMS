import { Request, Response } from "express";
import { wmsDbPool } from "../../config/db";

export async function getPgStatus(
  req: Request,
  res: Response
): Promise<void> {
  try {
    await wmsDbPool.query("SELECT 1");

    res.status(200).json({
      database: "connected",
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    res.status(500).json({
      database: "disconnected",
      timestamp: new Date().toISOString()
    });
  }
}
