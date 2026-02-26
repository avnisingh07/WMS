import app from "./app";
import { wmsDbPool } from "./shared/infrastructure/db";
import { initWMSTable } from "./models/response.model";
import { logger } from "./shared/logger/logger";

wmsDbPool
  .connect()
  .then(async () => {
    logger.info("Connected to WMS database");
    try {
      await initWMSTable();
    } catch (err) {
      logger.error("Failed to initialize WMS table:", err);
    }
  })
  .catch((err) => {
    logger.error("Failed to connect to WMS database", err);
  });

const PORT = 8000;

app.listen(PORT, "0.0.0.0", () => {
  logger.info(`WMS backend running on port ${PORT}`);
});
