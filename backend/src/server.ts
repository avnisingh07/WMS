import app from "./app";
import { wmsDbPool } from "./config/db";
import { initWMSTable, initWMSProdTable } from "./models/response.model";

wmsDbPool.connect()
  .then(async () => {
    console.log("Connected to WMS database");
    // Initialize tables
    try {
      await initWMSTable();
      await initWMSProdTable();
    } catch (err) {
      console.error("Failed to initialize WMS table:", err);
    }
  })
  .catch((err) => {
    console.error("Failed to connect to WMS database", err);
  });
const PORT = 8000;

app.listen(PORT, "0.0.0.0",() => {
  console.log(`WMS backend running on port ${PORT}`);
});
