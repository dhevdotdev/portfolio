import { HOME_TIME_ZONE } from "./format";
import type { Repo, RepoSnapshot } from "./types";

/** Repositories that are not worth a row: this site's own. */
const HIDDEN_REPOS = new Set(["portfolio"]);

export function reposUrl(user: string): string {
  return `https://api.github.com/users/${user}/repos?sort=pushed&per_page=30&type=owner`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Reads one repository from an API response, or null when a field it needs is missing. */
function parseRepo(input: unknown): Repo | null {
  if (!isRecord(input)) return null;
  const { name, html_url } = input;
  if (typeof name !== "string" || typeof html_url !== "string") return null;
  return {
    name,
    html_url,
    description: typeof input.description === "string" ? input.description : null,
    language: typeof input.language === "string" ? input.language : null,
    topics: Array.isArray(input.topics) ? input.topics.filter((t): t is string => typeof t === "string") : [],
    fork: input.fork === true,
  };
}

export function parseRepos(input: unknown): Repo[] {
  if (!Array.isArray(input)) return [];
  return input.map(parseRepo).filter((repo): repo is Repo => repo !== null);
}

/** The repositories worth listing: Dhev's own work, without forks and the profile repository. */
export function listedRepos(repos: Repo[], user: string): Repo[] {
  return repos.filter((repo) => !repo.fork && repo.name !== user && !HIDDEN_REPOS.has(repo.name));
}

/** Where the repository list on screen came from. */
export type RepoSource =
  | { kind: "checking" }
  | { kind: "live"; ms: number }
  | { kind: "snapshot"; reason: string };

// Set in Dhev's zone, so the server and every browser print the same day.
const dayMonthYear = new Intl.DateTimeFormat("en-GB", {
  timeZone: HOME_TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** One sentence on where the repository list came from. */
export function describeSource(source: RepoSource, snapshot: RepoSnapshot): string {
  if (source.kind === "live") return `Live from the GitHub API, answered in ${source.ms} ms.`;
  const saved = `Saved copy from ${dayMonthYear.format(new Date(snapshot.fetched_at))}`;
  return source.kind === "checking" ? `${saved}. Asking GitHub for a newer one.` : `${saved}. ${source.reason}.`;
}
