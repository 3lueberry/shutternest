import nextEnv from "@next/env";
import { readFile, readdir } from "node:fs/promises";
import { db } from "../lib/db";

nextEnv.loadEnvConfig(process.cwd(), true);
const pool = db();
const client = await pool.connect();
try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(408164712)");
  await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)");
  const applied = await client.query<{ name: string }>("SELECT name FROM schema_migrations");
  const files = (await readdir("migrations")).filter((file) => /^\d+.*\.sql$/.test(file)).sort();
  for (const file of files) {
    if (applied.rows.some(({ name }) => name === file)) continue;
    await client.query(await readFile(`migrations/${file}`, "utf8"));
    await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
    console.log(`Applied ${file}`);
  }
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
