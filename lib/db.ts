import { readFileSync } from "node:fs";
import { Pool } from "pg";
import { required } from "./env";

const globalDb = globalThis as typeof globalThis & { shutterPool?: Pool };

export function db() {
  if (!globalDb.shutterPool) {
    const connectionString = required("DATABASE_URL");
    const caPath = process.env.DATABASE_CA_PATH;
    if (caPath && ["sslmode", "sslcert", "sslkey", "sslrootcert"].some(
      (key) => new URL(connectionString).searchParams.has(key),
    )) {
      throw new Error("Set DATABASE_CA_PATH without SSL parameters in DATABASE_URL");
    }
    globalDb.shutterPool = new Pool({
      connectionString,
      ssl: caPath ? { ca: readFileSync(caPath, "utf8"), rejectUnauthorized: true } : undefined,
      max: 10,
      connectionTimeoutMillis: 5000,
    });
    globalDb.shutterPool.on("error", () => console.error('{"event":"postgres_idle_error"}'));
  }
  return globalDb.shutterPool;
}
