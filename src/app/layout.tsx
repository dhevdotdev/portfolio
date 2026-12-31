import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Martian_Mono } from "next/font/google";
import { getAbout, getIdentity, getLinks, getSkills } from "@/lib/data";
import "./globals.css";

// Exposed as --face-mono and --face-sans; globals.css builds the font stacks on them.
const mono = Martian_Mono({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--face-mono",
  display: "swap",
});
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--face-sans", display: "swap" });

export const viewport: Viewport = {
  themeColor: "#1e1e2e",
  colorScheme: "dark",
};

export function generateMetadata(): Metadata {
  const identity = getIdentity();
  const title = `${identity.handle} — ${identity.title}`;
  const description = getAbout().paragraphs[0];
  const url = `https://${identity.domain}`;

  return {
    title,
    description,
    metadataBase: new URL(url),
    authors: [{ name: identity.name, url }],
    openGraph: {
      type: "website",
      url,
      title,
      description,
      siteName: identity.domain,
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
    robots: { index: true, follow: true },
    verification: { google: "L4uKV8jxfxX3Ln7l0M-OPRpP3su_ah0B7TvNpVmLmBI" },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const identity = getIdentity();
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Person",
    name: identity.name,
    url: `https://${identity.domain}`,
    email: identity.email,
    jobTitle: identity.title,
    sameAs: getLinks().items.map((link) => link.url),
    knowsAbout: getSkills().groups.flatMap((group) => group.items),
  });

  return (
    <html lang="en" className={`${mono.variable} ${sans.variable}`}>
      <head>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
