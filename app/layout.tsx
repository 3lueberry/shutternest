import type { Metadata } from "next";
import "./styles.css";
import "./gallery/gallery.css";

export const metadata: Metadata = {
  title: { default: "ShutterNest", template: "%s · ShutterNest" },
  description: "A private photo gallery for your group.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
