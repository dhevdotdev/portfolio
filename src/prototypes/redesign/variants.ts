import type { ComponentType } from "react";
import { GraphVariant } from "./graph/graph";
import { PanesVariant } from "./panes/panes";
import { RefTrace } from "./ref/a";
import { RefChangelog } from "./ref/b";
import { RefLine } from "./ref/c";
import { RefSpec } from "./ref/d";
import { RefCrossReference } from "./ref/e";
import { ReferenceVariant } from "./reference/reference";
import type { PortfolioData } from "./shared";

export interface Variant {
  slug: string;
  name: string;
  Component: ComponentType<{ data: PortfolioData }>;
}

/**
 * Answers to what follows the hero, in picker order: Reference as it was, the five refinements
 * of it (ref-a to ref-e), then the two earlier layouts.
 */
export const VARIANTS: readonly Variant[] = [
  { slug: "reference", name: "Reference", Component: ReferenceVariant },
  { slug: "ref-a", name: "Trace", Component: RefTrace },
  { slug: "ref-b", name: "Changelog", Component: RefChangelog },
  { slug: "ref-c", name: "Line", Component: RefLine },
  { slug: "ref-d", name: "Spec", Component: RefSpec },
  { slug: "ref-e", name: "Cross-ref", Component: RefCrossReference },
  { slug: "graph", name: "Graph", Component: GraphVariant },
  { slug: "panes", name: "Panes", Component: PanesVariant },
];
