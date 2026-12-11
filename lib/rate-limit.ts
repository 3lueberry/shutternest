import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { db } from "./db";

export async function allowSignIn(email: string, headers: Headers) {
  // An ALB with X-Forwarded-For append mode adds the real source at the end.
  const forwarded = process.env.AUTH_TRUST_ALB === "true"
    ? headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()
    : undefined;
  const source = forwarded && isIP(forwarded) ? forwarded : "direct";
  const hash = (value: string) => createHash("sha256").update(value).digest("hex");

  const bounds = new Map([[`email:${hash(email)}`, 10], [`source:${hash(source)}`, 80]]);
  const { rows } = await db().query<{ bucket: string; attempts: number }>(`
    WITH current_window AS (
      SELECT floor(extract(epoch FROM now()) / 600)::bigint AS id
    ), prune AS (
      DELETE FROM sign_in_limits WHERE window_id < (SELECT id - 1 FROM current_window)
    )
    INSERT INTO sign_in_limits (bucket, window_id, attempts)
    SELECT unnest($1::text[]), id, 1 FROM current_window
    ON CONFLICT (bucket, window_id)
    DO UPDATE SET attempts = least(sign_in_limits.attempts + 1, 1000)
    RETURNING bucket, attempts
  `, [[...bounds.keys()]]);
  return rows.every(({ bucket, attempts }) => attempts <= (bounds.get(bucket) ?? 0));
}
