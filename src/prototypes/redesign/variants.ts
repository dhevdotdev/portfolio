import type { ComponentType } from "react";
import { RefTrace } from "./ref/a";
import type { PortfolioData } from "./shared";
import { TraceA } from "./trace/a";
import { TraceB } from "./trace/b";
import { TraceC } from "./trace/c";

export interface Variant {
  slug: string;
  name: string;
  Component: ComponentType<{ data: PortfolioData }>;
}

/**
 * Trace as it was accepted, then three takes on it that give life outside work a place:
 * woven into the timeline, as a section of its own, and as half of the page.
 */
export const VARIANTS: readonly Variant[] = [
  { slug: "ref-a", name: "Trace", Component: RefTrace },
  { slug: "trace-a", name: "Trace A", Component: TraceA },
  { slug: "trace-b", name: "Trace B", Component: TraceB },
  { slug: "trace-c", name: "Trace C", Component: TraceC },
];
