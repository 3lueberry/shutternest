import { db } from "./db";
import { deletePhoto } from "./storage";

export async function cleanPhotoObjects(limit: number) {
  const pending = await db().query<{ object_key: string }>(
    "SELECT object_key FROM photo_deletions ORDER BY queued_at, object_key LIMIT $1", [limit],
  );
  let removed = 0;
  for (const { object_key: key } of pending.rows) {
    try {
      // The keys are never reused. Repeating an already successful deletion is safe.
      await deletePhoto(key);
      await db().query("DELETE FROM photo_deletions WHERE object_key = $1", [key]);
      removed++;
    } catch (error) {
      console.error(JSON.stringify({ event: "photo_cleanup_failed", cause: error instanceof Error ? error.name : "unknown" }));
      break;
    }
  }
  return { attempted: pending.rows.length, removed };
}
