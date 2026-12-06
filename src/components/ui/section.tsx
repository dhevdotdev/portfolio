import type { ReactNode } from "react";
import { sectionLabel, type SectionId } from "@/lib/sections";
import "./section.css";

/** One section of the page: its heading, an optional note beside it, then the content. */
export function Section({ id, aside, children }: { id: SectionId; aside?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} tabIndex={-1} aria-labelledby={`${id}-heading`}>
      <div className="section-head">
        <h2 id={`${id}-heading`}>{sectionLabel(id)}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
