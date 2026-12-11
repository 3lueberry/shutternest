import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./auth";

export async function session() {
  // Access request headers before reading runtime secrets during page rendering.
  const requestHeaders = await headers();
  const current = await getAuth().api.getSession({ headers: requestHeaders });
  return current?.user.banned ? null : current;
}

export async function requireMember() {
  const current = await session();
  if (!current || current.user.mustChangePassword) redirect("/");
  return current.user;
}

export async function requireAdministrator() {
  const user = await requireMember();
  return user.role === "admin" ? user : null;
}
