"use server";

import { APIError } from "better-auth/api";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { emailPattern, field, galleryPath, usernamePattern, validPassword } from "@/lib/input";
import { cleanPhotoObjects } from "@/lib/photo-cleanup";
import { requireAdministrator } from "@/lib/session";
import type { FormResult } from "./types";

function memberFields(form: FormData) {
  return {
    email: field(form, "email").trim().toLowerCase(),
    username: field(form, "username").trim().toLowerCase(),
    active: form.get("active") === "on",
    uploadAllowed: form.get("uploadAllowed") === "on",
  };
}

function validMember(email: string, username: string) {
  return email.length <= 254 && emailPattern.test(email) && usernamePattern.test(username);
}

export async function createMember(_: FormResult, form: FormData): Promise<FormResult> {
  if (!await requireAdministrator()) return { error: "You don’t have permission to manage members." };
  const { email, username, active, uploadAllowed } = memberFields(form);
  const password = field(form, "password");
  if (!validMember(email, username) || !validPassword(password)) {
    return { error: "Enter a valid email, username and temporary password." };
  }

  try {
    await getAuth().api.createUser({
      body: { email, name: username, password, role: "user",
        data: { username, mustChangePassword: true, banned: !active, uploadAllowed } },
    });
  } catch (error) {
    const conflict = await db().query('SELECT id FROM "user" WHERE email = $1 OR username = $2', [email, username]);
    if (conflict.rowCount) return { error: "That email or username is already in use." };
    if (error instanceof APIError && error.statusCode === 400) return { error: "Check the member details and try again." };
    throw error;
  }
  revalidatePath("/u/[username]", "page");
  return { message: "Member created." };
}

export async function editMember(id: string, viewed: string, _: FormResult, form: FormData): Promise<FormResult> {
  const actor = await requireAdministrator();
  if (!actor) return { error: "You don’t have permission to manage members." };
  const { email, username, active, uploadAllowed } = memberFields(form);
  if (!validMember(email, username)) return { error: "Enter a valid email and username." };

  let previousUsername: string;
  try {
    const changed = await db().query<{ previous_username: string }>(
      `WITH target AS (
         SELECT id, email, banned, username FROM "user" WHERE id = $1 AND (role IS DISTINCT FROM 'admin' OR id = $5) FOR UPDATE
       ), changed AS (
         UPDATE "user" AS member
         SET email = $2, username = $3, name = $3,
             "emailVerified" = CASE WHEN target.email = $2 THEN member."emailVerified" ELSE false END,
             banned = CASE WHEN member.role = 'admin' THEN false ELSE NOT $4 END,
             upload_allowed = $6, "updatedAt" = now()
         FROM target WHERE member.id = target.id
         RETURNING member.id, target.username AS previous_username, (target.email <> $2 OR (target.banned IS TRUE) <> (member.banned IS TRUE)) AS revoke
       ), revoked AS (
         DELETE FROM "session" USING changed WHERE "userId" = changed.id AND changed.revoke AND changed.id <> $5
       )
       SELECT previous_username FROM changed`,
      [id, email, username, active, actor.id, uploadAllowed],
    );
    if (!changed.rows[0]) return { error: "That account cannot be edited." };
    previousUsername = changed.rows[0].previous_username;
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return { error: "That email or username is already in use." };
    throw error;
  }

  revalidatePath("/u/[username]", "page");
  if (id === actor.id && username !== actor.username) redirect(`${galleryPath(username)}?tab=admin`);
  if (id === viewed && id !== actor.id && (!active || username !== previousUsername)) {
    redirect(`${galleryPath(active ? username : actor.username)}?tab=admin`);
  }
  return { message: "Member updated." };
}

export async function removeMember(id: string, viewed: string, _: FormResult): Promise<FormResult> {
  const actor = await requireAdministrator();
  if (!actor) return { error: "You don’t have permission to manage members." };
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const target = await client.query<{ role: string | null }>('SELECT role FROM "user" WHERE id = $1 FOR UPDATE', [id]);
    if (target.rows[0]?.role === "admin") {
      await client.query("ROLLBACK");
      return { error: "Superadmin accounts cannot be deleted." };
    }
    await client.query(
      `WITH removed AS (DELETE FROM photos WHERE owner_id = $1 RETURNING object_key)
       INSERT INTO photo_deletions (object_key) SELECT object_key FROM removed ON CONFLICT DO NOTHING`,
      [id],
    );
    await client.query('DELETE FROM "user" WHERE id = $1', [id]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  after(() => cleanPhotoObjects(8));
  revalidatePath("/u/[username]", "page");
  if (id === viewed) redirect(`${galleryPath(actor.username)}?tab=admin`);
  return { message: "Member deleted." };
}
