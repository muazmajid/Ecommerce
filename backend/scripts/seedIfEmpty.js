/**
 * Idempotent first-run seeding, used by docker-compose (the `seed` service).
 *
 *  - Categories + products are loaded only when the Products table is empty.
 *  - An admin is created only when the Admins table is empty AND
 *    ADMIN_EMAIL / ADMIN_PASSWORD are set.
 *
 * Safe to run on every `docker compose up`: once data exists it does nothing.
 *
 * Usage (from backend/): node scripts/seedIfEmpty.js
 */
const path = require("path");
const { execFileSync } = require("child_process");
const { getPool } = require("../src/config/db");

const backendDir = path.join(__dirname, "..");

function run(script, args = []) {
  execFileSync("node", [script, ...args], { cwd: backendDir, stdio: "inherit" });
}

async function count(pool, table) {
  const result = await pool.request().query(`SELECT COUNT(*) AS n FROM ${table}`);
  return Number(result.recordset[0].n);
}

async function main() {
  const pool = await getPool();

  if ((await count(pool, "Products")) === 0) {
    console.log("[seed] Products table is empty - seeding categories and products");
    run("seedCategories.js");
    run("seedMockProducts.js");
  } else {
    console.log("[seed] Products already present - skipping catalogue seed");
  }

  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_USERNAME, ADMIN_NAME } = process.env;
  if ((await count(pool, "Admins")) === 0) {
    if (ADMIN_EMAIL && ADMIN_PASSWORD) {
      console.log(`[seed] Creating admin ${ADMIN_EMAIL}`);
      run("scripts/createAdmin.js", [
        ADMIN_USERNAME || "admin",
        ADMIN_EMAIL,
        ADMIN_PASSWORD,
        ADMIN_NAME || "TRACE Admin",
      ]);
    } else {
      console.log("[seed] No admin exists and ADMIN_EMAIL/ADMIN_PASSWORD not set - skipping");
    }
  } else {
    console.log("[seed] Admin already present - skipping");
  }

  process.exit(0);
}

main().catch((err) => {
  console.error("[seed] failed:", err.message || err);
  process.exit(1);
});
