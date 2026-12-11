"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { db } from "@/lib/db";
import { field, galleryPath, photoIdPattern } from "@/lib/input";
import { cleanPhotoObjects } from "@/lib/photo-cleanup";
import { requireMember } from "@/lib/session";
import type { FormResult } from "./types";

export async function updateTitle(_: FormResult, form: FormData): Promise<FormResult> {
  const user = await requireMember();
  const title = field(form, "title").trim();
  if (!title || title.length > 60) return { error: "Enter a title of 1–60 characters." };

  const changed = await db().query('UPDATE "user" SET gallery_title = $1 WHERE id = $2 AND banned IS NOT TRUE', [title, user.id]);
  if (!changed.rowCount) return { error: "Your gallery is no longer available." };
  revalidatePath(galleryPath(user.username));
  return { message: "Gallery title updated." };
}

export async function selectAvatar(_: FormResult, form: FormData): Promise<FormResult> {
  const user = await requireMember();
  const value = field(form, "photoId");
  if (value && !photoIdPattern.test(value)) return { error: "Select a photo from your gallery." };

  const changed = await db().query(
    `UPDATE "user" SET avatar_photo_id = $1::uuid
      WHERE id = $2 AND banned IS NOT TRUE
      AND ($1::uuid IS NULL OR EXISTS (SELECT FROM photos WHERE id = $1 AND owner_id = $2))`,
    [value || null, user.id],
  ).catch((error: { code?: string }) => {
    if (error.code === "23503") return null;
    throw error;
  });
  if (!changed?.rowCount) return { error: "That photo is no longer available in your gallery." };
  revalidatePath("/u/[username]", "page");
  return { message: "Profile photo updated." };
}

export async function removePhoto(id: string, _: FormResult): Promise<FormResult> {
  const user = await requireMember();
  if (!photoIdPattern.test(id)) return { error: "That photo is not available." };

  await db().query(
    `WITH owner AS (
       SELECT id FROM "user" WHERE id = $2 AND banned IS NOT TRUE FOR UPDATE
     ), removed AS (
       DELETE FROM photos USING owner WHERE photos.id = $1 AND photos.owner_id = owner.id RETURNING object_key
     )
     INSERT INTO photo_deletions (object_key) SELECT object_key FROM removed ON CONFLICT DO NOTHING`,
    [id, user.id],
  );
  after(() => cleanPhotoObjects(8));
  revalidatePath("/u/[username]", "page");
  return { message: "Photo removed." };
}
