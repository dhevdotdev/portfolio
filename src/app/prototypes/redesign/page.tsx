import type { Metadata } from "next";
import { Harness } from "@/prototypes/redesign/harness";
import { loadPortfolio } from "@/prototypes/redesign/load";

export const metadata: Metadata = {
  title: "Redesign directions",
  robots: { index: false, follow: false },
};

export default function RedesignPrototypes() {
  return <Harness data={loadPortfolio()} />;
}
