import { Images, ShieldCheck, UsersRound } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/app/gallery/avatar";
import { Members } from "@/app/gallery/members";
import { Photos } from "@/app/gallery/photos";
import { Profile } from "@/app/gallery/profile";
import type { AdminMember, GalleryPhoto, GalleryProfile, MemberPreview } from "@/app/gallery/types";
import { Header } from "@/app/header";
import { db } from "@/lib/db";
import { galleryPath } from "@/lib/input";
import { requireMember } from "@/lib/session";

export default async function Gallery({
  params, searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const [viewer, { username }, { tab }] = await Promise.all([requireMember(), params, searchParams]);
  const canManage = viewer.role === "admin";
  if (tab === "admin" && !canManage) notFound();
  const selected = tab === "admin" || tab === "friends" ? tab : "photos";
  const pool = db();
  const { rows: [owner] } = await pool.query<GalleryProfile & { id: string }>(
    `SELECT id, username, gallery_title AS title, avatar_photo_id AS "avatarId"
     FROM "user" WHERE username = $1 AND banned IS NOT TRUE`,
    [username],
  );
  if (!owner) notFound();

  const own = viewer.id === owner.id;
  const [photos, friends, members] = await Promise.all([
    own || selected === "photos" ? pool.query<GalleryPhoto>(
      "SELECT id, width, height, description FROM photos WHERE owner_id = $1 ORDER BY created_at DESC, id DESC", [owner.id],
    ).then(({ rows }) => rows) : [],
    selected === "friends" ? pool.query<MemberPreview>(
      `SELECT username, avatar_photo_id AS "avatarId" FROM "user"
       WHERE banned IS NOT TRUE AND id <> $1 ORDER BY username`, [viewer.id],
    ).then(({ rows }) => rows) : [],
    selected === "admin" ? pool.query<AdminMember>(
      `SELECT id, username, email, banned IS NOT TRUE AS active,
       upload_allowed AS "uploadAllowed", role IS NOT DISTINCT FROM 'admin' AS privileged FROM "user" ORDER BY username`,
    ).then(({ rows }) => rows) : [],
  ]);
  const path = galleryPath(owner.username);

  return (
    <>
      <Header username={viewer.username} />
      <main className="frame content">
        <Profile key={`profile:${owner.id}`} profile={owner} own={own} photos={own ? photos : []} />
        <nav className="gallery-tabs" aria-label="Gallery sections">
          <Link href={path} aria-label="Gallery" title="Gallery" aria-current={selected === "photos" ? "page" : undefined}>
            <Images size={22} aria-hidden="true" />
          </Link>
          <Link href={`${path}?tab=friends`} aria-label="Friends" title="Friends" aria-current={selected === "friends" ? "page" : undefined}>
            <UsersRound size={22} aria-hidden="true" />
          </Link>
          {canManage && (
            <Link href={`${path}?tab=admin`} aria-label="Manage users" title="Manage users" aria-current={selected === "admin" ? "page" : undefined}>
              <ShieldCheck size={22} aria-hidden="true" />
            </Link>
          )}
        </nav>
        {selected === "photos" && (
          <Photos key={`photos:${owner.id}`} photos={photos} username={owner.username} own={own} uploadAllowed={viewer.uploadAllowed} />
        )}
        {selected === "friends" && (
          friends.length ? (
            <ul className="friend-list" aria-label="Friends">
              {friends.map((friend) => (
                <li key={friend.username}>
                  <Link className="friend-cell" href={galleryPath(friend.username)}>
                    <Avatar id={friend.avatarId} />
                    <span>@{friend.username}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="no-friends muted">No other members to show.</p>
        )}
        {selected === "admin" && <Members key={`members:${owner.id}`} members={members} actorId={viewer.id} viewed={owner.id} />}
      </main>
    </>
  );
}
