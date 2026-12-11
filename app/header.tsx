import Link from "next/link";
import { galleryPath } from "@/lib/input";
import { signOut } from "./actions";

export function Header({ username }: { username?: string }) {
  return (
    <header className="site-header">
      <div className="frame header-inner">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          ShutterNest
        </Link>
        {username && (
          <nav aria-label="Account">
            <Link href={galleryPath(username)}>My gallery</Link>
            <form action={signOut}><button className="quiet" type="submit">Sign out</button></form>
          </nav>
        )}
      </div>
    </header>
  );
}
