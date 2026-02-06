import app from "./app";
import { wmsDbPool } from "./config/db";
wmsDbPool.connect()
  .then(() => {
    console.log("Connected to WMS database");
  })
  .catch((err) => {
    console.error("Failed to connect to WMS database", err);
  });
const PORT = 8000;

app.listen(PORT, () => {
  console.log(`WMS backend running on port ${PORT}`);
});
