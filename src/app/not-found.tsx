import type { Metadata } from "next";
import Link from "next/link";
import "./not-found.css";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="not-found wrap">
      <h1>Page not found</h1>
      <p>Nothing lives at this address.</p>
      <ul className="links">
        <li>
          <Link href="/">Back to the home page</Link>
        </li>
      </ul>
    </main>
  );
}
