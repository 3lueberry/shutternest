import nextEnv from "@next/env";
import { db } from "../lib/db";
import { cleanPhotoObjects } from "../lib/photo-cleanup";

nextEnv.loadEnvConfig(process.cwd());
try {
  while (true) {
    const result = await cleanPhotoObjects(25);
    if (result.removed !== result.attempted) throw new Error("Pending object deletions remain; retry after restoring storage access.");
    if (result.attempted < 25) break;
  }
  console.log("Pending photo deletions processed.");
} finally {
  await db().end();
}
