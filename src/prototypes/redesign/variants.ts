import type { ComponentType } from "react";
import { ConsoleDirection } from "./console/console";
import { DatasheetDirection } from "./datasheet/datasheet";
import { TelemetryDirection } from "./telemetry/telemetry";
import type { PortfolioData } from "./shared";

export interface Variant {
  slug: string;
  name: string;
  Component: ComponentType<{ data: PortfolioData }>;
}

/** The directions, in picker order. */
export const VARIANTS: readonly Variant[] = [
  { slug: "console", name: "Console", Component: ConsoleDirection },
  { slug: "datasheet", name: "Datasheet", Component: DatasheetDirection },
  { slug: "telemetry", name: "Telemetry", Component: TelemetryDirection },
];
