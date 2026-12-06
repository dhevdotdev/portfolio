"use client";

import { useRepoFeed } from "@/components/repo-feed";
import { useActiveSection } from "@/hooks/use-active-section";
import { SECTIONS, type SectionCounts } from "@/lib/sections";
import { PaletteTrigger } from "./command-palette";
import "./section-rail.css";

const SECTION_IDS = SECTIONS.map((section) => section.id);

/**
 * The index: every section with how many entries it holds, the one being read marked, and the
 * button that opens search. Sticky beside the page where there is room, a list above it otherwise.
 */
export function SectionRail({ counts }: { counts: SectionCounts }) {
  const { repos } = useRepoFeed();
  const active = useActiveSection(SECTION_IDS);
  const shown: SectionCounts = { ...counts, repositories: repos.length };

  return (
    <nav className="rail" aria-label="Sections">
      <ol role="list">
        {SECTIONS.map(({ id, label }) => (
          <li key={id}>
            <a href={`#${id}`} aria-current={active === id ? "location" : undefined}>
              <span>{label}</span>
              {shown[id] !== undefined && <span className="rail-count">{shown[id]}</span>}
            </a>
          </li>
        ))}
      </ol>
      <PaletteTrigger />
    </nav>
  );
}
