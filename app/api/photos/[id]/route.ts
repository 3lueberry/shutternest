import { db } from "@/lib/db";
import { photoIdPattern } from "@/lib/input";
import { session } from "@/lib/session";
import { getPhoto } from "@/lib/storage";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const current = await session();
  if (!current || current.user.mustChangePassword) {
    return new Response(null, { status: 401, headers: privateHeaders });
  }

  const { id } = await params;
  if (!photoIdPattern.test(id)) {
    return new Response(null, { status: 404, headers: privateHeaders });
  }
  const { rows } = await db().query<{ object_key: string; size_bytes: number }>(
    'SELECT object_key, size_bytes FROM photos JOIN "user" ON "user".id = photos.owner_id WHERE photos.id = $1 AND banned IS NOT TRUE', [id],
  );
  if (!rows[0]) return new Response(null, { status: 404, headers: privateHeaders });

  try {
    const object = await getPhoto(rows[0].object_key);
    if (!object.Body) throw new Error("Missing object body");
    return new Response(object.Body.transformToWebStream(), {
      headers: { ...privateHeaders, "Content-Type": "image/jpeg", "Content-Length": String(rows[0].size_bytes) },
    });
  } catch (error) {
    const missing = error instanceof Error && error.name === "NoSuchKey";
    console.error(JSON.stringify({ event: "photo_read_failed", missing }));
    return new Response(null, { status: missing ? 404 : 503, headers: privateHeaders });
  }
}
