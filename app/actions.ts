"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { APIError } from "better-auth/api";
import sharp from "sharp";
import { getAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { emailPattern, field, galleryPath, validPassword } from "@/lib/input";
import { allowSignIn } from "@/lib/rate-limit";
import { requireMember, session } from "@/lib/session";
import { deletePhoto, putPhoto } from "@/lib/storage";

import type { FormResult } from "./gallery/types";

const maxPhotoBytes = 5 * 1024 * 1024;

export async function signIn(_: FormResult, form: FormData): Promise<FormResult> {
  const email = field(form, "email").trim().toLowerCase();
  const password = field(form, "password");
  if (!emailPattern.test(email) || email.length > 254 || !password || password.length > 128) {
    return { error: "Enter your email and password." };
  }

  const requestHeaders = await headers();
  if (!await allowSignIn(email, requestHeaders)) {
    return { error: "Too many sign-in attempts. Try again in a few minutes." };
  }
  try {
    await getAuth().api.signInEmail({ headers: requestHeaders, body: { email, password } });
  } catch (error) {
    if (error instanceof APIError && [400, 401, 403].includes(error.statusCode)) {
      return { error: "That email or password didn’t match." };
    }
    throw error;
  }
  redirect("/");
}

export async function signOut() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/");
}

export async function changePassword(_: FormResult, form: FormData): Promise<FormResult> {
  const current = await session();
  if (!current?.user.mustChangePassword) redirect("/");
  const currentPassword = field(form, "currentPassword");
  const newPassword = field(form, "newPassword");
  if (!validPassword(newPassword) || newPassword === currentPassword || newPassword !== field(form, "confirmPassword")) {
    return { error: "Choose a different password of 12–128 characters and confirm it." };
  }
  if (!validPassword(currentPassword)) return { error: "Enter your current password." };

  try {
    await getAuth().api.changePassword({
      headers: await headers(),
      body: { currentPassword, newPassword, revokeOtherSessions: true },
    });
  } catch (error) {
    if (error instanceof APIError && error.statusCode === 400) {
      return { error: "Your current password didn’t match." };
    }
    throw error;
  }

  await db().query('UPDATE "user" SET "mustChangePassword" = false WHERE id = $1', [current.user.id]);
  redirect(galleryPath(current.user.username));
}

export async function uploadPhoto(username: string, _: FormResult, form: FormData): Promise<FormResult> {
  const user = await requireMember();
  if (user.username !== username) return { error: "You can only upload to your own gallery." };
  if (!user.uploadAllowed) return { error: "Uploads are disabled for your account." };

  const file = form.get("photo");
  const description = field(form, "description").trim();
  if (!(file instanceof File) || file.size === 0 || file.size > maxPhotoBytes || description.length > 160) {
    return { error: "Choose a JPEG up to 5 MB and keep its description under 160 characters." };
  }

  let jpeg: Awaited<ReturnType<typeof encodeJpeg>>;
  try {
    jpeg = await encodeJpeg(file);
  } catch {
    return { error: "That file could not be decoded as a JPEG." };
  }

  if (jpeg.data.length > maxPhotoBytes) return { error: "Choose a smaller JPEG." };
  const id = randomUUID();
  const key = `photos/${user.id}/${id}.jpg`;
  try {
    await putPhoto(key, jpeg.data);
    const saved = await db().query(
      `WITH eligible AS (
         SELECT id FROM "user" WHERE id = $2 AND banned IS NOT TRUE AND upload_allowed FOR UPDATE
       )
       INSERT INTO photos (id, owner_id, object_key, size_bytes, width, height, description)
       SELECT $1, id, $3, $4, $5, $6, $7 FROM eligible`,
      [id, user.id, key, jpeg.data.length, jpeg.info.width, jpeg.info.height, description],
    );
    if (!saved.rowCount) {
      await db().query("INSERT INTO photo_deletions (object_key) VALUES ($1) ON CONFLICT DO NOTHING", [key]);
      await deletePhoto(key);
      await db().query("DELETE FROM photo_deletions WHERE object_key = $1", [key]);
      return { error: "Uploads are disabled for your account." };
    }
  } catch {
    console.error(JSON.stringify({ event: "photo_upload_failed" }));
    try {
      const saved = await db().query("SELECT 1 FROM photos WHERE id = $1", [id]);
      if (saved.rowCount) {
        revalidatePath(galleryPath(username));
        return { message: "Photo uploaded." };
      }
      await db().query("INSERT INTO photo_deletions (object_key) VALUES ($1) ON CONFLICT DO NOTHING", [key]);
      await deletePhoto(key);
      await db().query("DELETE FROM photo_deletions WHERE object_key = $1", [key]);
    } catch {
      console.error(JSON.stringify({ event: "photo_cleanup_failed", key }));
    }
    return { error: "The photo couldn’t be saved. Try again." };
  }

  revalidatePath(galleryPath(username));
  return { message: "Photo uploaded." };
}

async function encodeJpeg(file: File) {
  const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24_000_000, failOn: "warning" });
  if ((await image.metadata()).format !== "jpeg") throw new Error("Not JPEG");
  return image.rotate().resize(2400, 2400, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 86 }).toBuffer({ resolveWithObject: true });
}
