import type { ComponentType } from "react";
import { RefTrace } from "./ref/a";
import type { PortfolioData } from "./shared";

export interface Variant {
  slug: string;
  name: string;
  Component: ComponentType<{ data: PortfolioData }>;
}

/** Trace, the accepted direction, with life outside work as links in About. */
export const VARIANTS: readonly Variant[] = [
  { slug: "ref-a", name: "Trace", Component: RefTrace },
];
