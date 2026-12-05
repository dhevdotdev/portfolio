import type { ComponentType } from "react";
import { ConsoleDirection } from "./console/console";
import { FeatureDirection } from "./feature/feature";
import { HorizonDirection } from "./horizon/horizon";
import type { PortfolioData } from "./shared";

export interface Variant {
  slug: string;
  name: string;
  Component: ComponentType<{ data: PortfolioData }>;
}

/** The directions, in picker order. */
export const VARIANTS: readonly Variant[] = [
  { slug: "console", name: "Console", Component: ConsoleDirection },
  { slug: "feature", name: "Feature", Component: FeatureDirection },
  { slug: "horizon", name: "Horizon", Component: HorizonDirection },
];
