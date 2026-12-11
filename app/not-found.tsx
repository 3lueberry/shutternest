import Link from "next/link";
import { Header } from "./header";

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="entry">
        <section className="panel">
          <h1>Page not found</h1>
          <p className="intro">This page doesn’t exist or isn’t available to you.</p>
          <Link className="button" href="/">Back to ShutterNest</Link>
        </section>
      </main>
    </>
  );
}
