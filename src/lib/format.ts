import type { Identity } from "./types";

/** Where Dhev is. The data files give the city; the zone follows from it. */
export const HOME_TIME_ZONE = "Asia/Kolkata";

/** Sets the straight quotes and apostrophes the data is typed with as typographic ones. */
export function typeset(text: string): string {
  return text
    .replace(/(^|[\s([{—–-])"/g, "$1“")
    .replace(/"/g, "”")
    .replace(/(^|[\s([{—–-])'/g, "$1‘")
    .replace(/'/g, "’");
}

/** "Jun 2024 – Present", with an en dash and no break inside either end. */
export function dateRange(start: string, end: string): string {
  return `${start.replace(/ /g, "\u00a0")} – ${end.replace(/ /g, "\u00a0")}`;
}

/** True while a range from the data is still open: its end is "Present", not a date. */
export function isOpen(end: string): boolean {
  return !/\d{4}/.test(end);
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * A date from the data ("Jun 2024", "2020", "Present") as a month count, so ranges compare.
 * A bare year means January at the start of a range and December at its end.
 */
export function monthNumber(text: string, edge: "start" | "end"): number {
  const found = /(?:([A-Za-z]{3})[A-Za-z]*\s+)?(\d{4})/.exec(text);
  if (!found) return Number.POSITIVE_INFINITY;
  const month = found[1] ? MONTHS.indexOf(found[1].toLowerCase()) : edge === "start" ? 0 : 11;
  return Number(found[2]) * 12 + Math.max(0, month);
}

export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A URL without its scheme, "www." or trailing slash. */
export function hostAndPath(url: string): string {
  try {
    const u = new URL(url);
    return (u.host.replace(/^www\./, "") + u.pathname).replace(/\/$/, "");
  } catch {
    return url;
  }
}

/** The resume's path on this site. */
export function resumePath(identity: Identity): string {
  return identity.resume_url ? new URL(identity.resume_url).pathname : "/resume.pdf";
}

/** The command that opens this site in a terminal. */
export function sshCommand(identity: Identity): string {
  return `ssh ssh.${identity.domain}`;
}
