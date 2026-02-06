import { wmsDbPool } from "./db";

async function testDb() {
  const res = await wmsDbPool.query("SELECT current_database(), current_user");
  console.log(res.rows[0]);
  process.exit(0);
}

testDb();
