import type { ReactNode } from "react";
import { Section } from "@/components/ui/section";
import { typeset } from "@/lib/format";
import type { About as AboutData, LinkItem, Links } from "@/lib/types";
import "./about.css";

/**
 * What each personal account keeps, by the icon its link carries in data/links.json, and the
 * words in the About text that name it. Those words become the link: the accounts are part of
 * who Dhev is, not ways to reach him, so they appear here and nowhere else.
 */
const KEPT: Record<string, { name: string; phrase: RegExp }> = {
  trakt: { name: "Trakt", phrase: /\bart films\b|\bfilms\b/i },
  anilist: { name: "AniList", phrase: /\banime\b/i },
  hardcover: { name: "Hardcover", phrase: /\bbooks\b|\breading\b/i },
};

/** A paragraph with the first mention of each pastime linked to where it is kept. */
function withPastimeLinks(text: string, links: LinkItem[]): ReactNode[] {
  const hits = links
    .flatMap((link) => {
      const kept = KEPT[link.icon];
      const found = kept?.phrase.exec(text);
      return kept && found ? [{ link, name: kept.name, at: found.index, words: found[0] }] : [];
    })
    .sort((a, b) => a.at - b.at);

  const out: ReactNode[] = [];
  let done = 0;
  for (const { link, name, at, words } of hits) {
    if (at < done) continue;
    out.push(text.slice(done, at));
    out.push(
      <a key={link.url} className="inline-link" href={link.url} target="_blank" rel="noopener noreferrer">
        {words}
        <span className="visually-hidden"> on {name}</span>
      </a>,
    );
    done = at + words.length;
  }
  out.push(text.slice(done));
  return out;
}

export function About({ about, links }: { about: AboutData; links: Links }) {
  const personal = links.items.filter((link) => link.personal);
  return (
    <Section id="about">
      <div className="prose">
        {about.paragraphs.map((paragraph) => (
          <p key={paragraph}>{withPastimeLinks(typeset(paragraph), personal)}</p>
        ))}
      </div>
    </Section>
  );
}
