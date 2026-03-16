import app from "./app";
import { wmsDbPool } from "./shared/infrastructure/db";
import { initWMSTable } from "./models/response.model";
import { logger } from "./shared/logger/logger";
import { startFmsStatusPoller } from "./modules/production/production.poller";
import { syncFmsTaskStatuses } from "./modules/production/production.service";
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

startFmsStatusPoller(5000);
const PORT = 8000;

// Start FMS status sync — runs every 5 seconds
setInterval(() => {
  syncFmsTaskStatuses().catch((err) =>
    console.error("[FMS sync] error:", err)
  );
}, 5000);

console.log("[FMS sync] polling started (5s interval)");

app.listen(PORT, "0.0.0.0", () => {
  logger.info(`WMS backend running on port ${PORT}`);
});



