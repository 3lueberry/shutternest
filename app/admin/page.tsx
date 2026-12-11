import { notFound, redirect } from "next/navigation";
import { galleryPath } from "@/lib/input";
import { requireAdministrator } from "@/lib/session";

export default async function Admin() {
  const user = await requireAdministrator();
  if (!user) notFound();
  redirect(`${galleryPath(user.username)}?tab=admin`);
}
