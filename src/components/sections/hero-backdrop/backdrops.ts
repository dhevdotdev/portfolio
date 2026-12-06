import contributions from "@/snapshots/github-contributions.json";
import type { Scene } from "./runner";
import { createCommits } from "./scenes/commits";
import { createContours } from "./scenes/contours";
import { createDay } from "./scenes/day";
import { createGlyphs } from "./scenes/glyphs";
import { createTrace } from "./scenes/trace";

export interface Backdrop {
  id: string;
  name: string;
  /** What it is, in a sentence. Shown as the picker's tooltip. */
  idea: string;
  /** Absent for the plain page: nothing is drawn and no canvas is made. */
  create?: () => Scene;
}

/*
 * The hero backdrops Dhev is choosing between. Once he picks, keep that one scene, delete the
 * rest with picker.tsx and picker.css, and record the choice in DESIGN.md.
 */
export const BACKDROPS: readonly Backdrop[] = [
  { id: "plain", name: "Plain", idea: "Nothing behind the name: the full-screen hero on the page colour alone." },
  {
    id: "trace",
    name: "Trace",
    idea: "A tracer left running: spans stream in from the right edge, which is now, in the career chart's colours.",
    create: createTrace,
  },
  {
    id: "glyphs",
    name: "Glyphs",
    idea: "Weather set in type: a slow noise field drawn in the page's own monospace characters.",
    create: createGlyphs,
  },
  {
    id: "contours",
    name: "Contours",
    idea: "A survey map of slowly moving ground: contour lines with every fourth drawn heavier.",
    create: createContours,
  },
  {
    id: "commits",
    name: "Commits",
    idea: "The last year of the real GitHub contribution calendar, enlarged and passing like a strip of film.",
    create: () => createCommits(contributions.levels),
  },
  {
    id: "day",
    name: "Day",
    idea: "Today in Chennai on a 24-hour axis: the sun's path, the night hours, and a line at the time there now.",
    create: createDay,
  },
];

/** The backdrop shown when the address does not ask for one. */
export const DEFAULT_BACKDROP = "trace";

export const BACKDROP_PARAM = "hero";
