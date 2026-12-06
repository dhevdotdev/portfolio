/** The sections of the page, in order. The index, the headings and search all read this list. */
export const SECTIONS = [
  { id: "about", label: "About" },
  { id: "work", label: "Work" },
  { id: "education", label: "Education" },
  { id: "notable", label: "Notable" },
  { id: "stack", label: "Stack" },
  { id: "repositories", label: "Repositories" },
  { id: "contact", label: "Contact" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];

/** How many entries a section holds, for the sections where that is worth showing. */
export type SectionCounts = Partial<Record<SectionId, number>>;

export function sectionLabel(id: SectionId): string {
  return SECTIONS.find((section) => section.id === id)?.label ?? id;
}
