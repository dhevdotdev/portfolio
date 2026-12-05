import type { ComponentType } from "react";
import { GraphVariant } from "./graph/graph";
import { PanesVariant } from "./panes/panes";
import { ReferenceVariant } from "./reference/reference";
import type { PortfolioData } from "./shared";

export interface Variant {
  slug: string;
  name: string;
  Component: ComponentType<{ data: PortfolioData }>;
}

/** Three answers to what follows the hero, in picker order. */
export const VARIANTS: readonly Variant[] = [
  { slug: "reference", name: "Reference", Component: ReferenceVariant },
  { slug: "graph", name: "Graph", Component: GraphVariant },
  { slug: "panes", name: "Panes", Component: PanesVariant },
];
