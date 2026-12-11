import { redirect } from "next/navigation";
import { galleryPath } from "@/lib/input";
import { session } from "@/lib/session";
import { signOut } from "./actions";
import { ChangePasswordForm, SignInForm } from "./forms";
import { Header } from "./header";

export default async function Home() {
  const current = await session();
  if (current && !current.user.mustChangePassword) redirect(galleryPath(current.user.username));

  return (
    <>
      <Header />
      <main className="entry">
        <section className="panel" aria-labelledby="entry-title">
          <h1 id="entry-title">{current ? "Set a new password" : "Sign in to ShutterNest"}</h1>
          <p className="intro">
            {current ? "Replace your temporary password before opening the gallery." : "A private photo gallery for your group."}
          </p>
          {current ? <ChangePasswordForm /> : <SignInForm />}
          {current && <form className="entry-signout" action={signOut}><button className="quiet">Sign out</button></form>}
        </section>
      </main>
    </>
  );
}
