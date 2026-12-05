import { Instrument_Sans, Martian_Mono } from "next/font/google";

const mono = Martian_Mono({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--v-mono",
  display: "swap",
});
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--v-sans", display: "swap" });

/** Class names that expose the two families as --v-mono and --v-sans. */
export const fontVars = `${mono.variable} ${sans.variable}`;
