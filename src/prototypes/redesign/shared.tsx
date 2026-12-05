"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type {
  About,
  AchievementItem,
  Achievements,
  Education,
  Experience,
  Identity,
  Links,
  Skills,
} from "@/lib/types";

/** Everything a direction renders, read from data/*.json by the server page. */
export interface PortfolioData {
  identity: Identity & { resume_url?: string };
  about: About;
  experience: Experience;
  education: Education;
  achievements: Achievements;
  skills: Skills;
  links: Links;
  snapshot: RepoSnapshot;
  /** When the page was built, as an ISO timestamp. */
  builtAt: string;
}

export interface Repo {
  name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  language: string | null;
  stargazers_count: number;
  pushed_at: string;
  topics: string[];
  fork: boolean;
}

export interface RepoSnapshot {
  user: string;
  fetched_at: string;
  repos: Repo[];
}

/** Where Dhev is. The data files give the city; the zone and coordinates follow from it. */
export const HOME = {
  timeZone: "Asia/Kolkata",
  /** India keeps UTC+5:30 all year. */
  utcOffsetMinutes: 330,
  lat: 13.0827,
  lon: 80.2707,
} as const;

const timeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: HOME.timeZone,
  hour: "numeric",
  minute: "2-digit",
});

export function formatHomeTime(date: Date): string {
  return timeFormat.format(date).toLowerCase();
}

/** The current time where Dhev is, or null until the page has hydrated. */
export function useHomeTime(): string | null {
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setTime(formatHomeTime(new Date()));
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);
  return time;
}

/** Copies text and reports success for a short while, so a button can confirm it. */
export function useCopy(resetAfter = 1800) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy(text: string) {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      // Clipboard API is unavailable on insecure origins and in some embedded browsers.
      const field = document.createElement("textarea");
      field.value = text;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      field.remove();
    }
    if (!ok) return;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), resetAfter);
  }

  return { copied, copy };
}

/** A style object that may also set CSS custom properties. */
export type CSSVars = CSSProperties & { [key: `--${string}`]: string | number };

const HIDDEN_REPOS = new Set(["portfolio"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Reads one repository from an API response, or null when a field it needs is missing. */
function parseRepo(input: unknown): Repo | null {
  if (!isRecord(input)) return null;
  const { name, html_url, pushed_at } = input;
  if (typeof name !== "string" || typeof html_url !== "string" || typeof pushed_at !== "string") {
    return null;
  }
  return {
    name,
    html_url,
    pushed_at,
    description: typeof input.description === "string" ? input.description : null,
    homepage: typeof input.homepage === "string" && input.homepage !== "" ? input.homepage : null,
    language: typeof input.language === "string" ? input.language : null,
    stargazers_count: typeof input.stargazers_count === "number" ? input.stargazers_count : 0,
    topics: Array.isArray(input.topics)
      ? input.topics.filter((t): t is string => typeof t === "string")
      : [],
    fork: input.fork === true,
  };
}

function parseRepos(input: unknown): Repo[] {
  if (!Array.isArray(input)) return [];
  return input.map(parseRepo).filter((r): r is Repo => r !== null);
}

function visible(repos: Repo[], user: string): Repo[] {
  return repos.filter((r) => !r.fork && r.name !== user && !HIDDEN_REPOS.has(r.name));
}

/** Where the repository list on screen came from. */
export type RepoSource =
  | { kind: "checking" }
  | { kind: "live"; ms: number; at: number }
  | { kind: "snapshot"; reason: string };

/**
 * Repositories, newest push first, with where they came from: the build-time snapshot until
 * a live fetch replaces it, and still the snapshot when GitHub refuses or cannot be reached.
 */
export function useRepoFeed(snapshot: RepoSnapshot): { repos: Repo[]; source: RepoSource } {
  const [repos, setRepos] = useState(() => visible(snapshot.repos, snapshot.user));
  const [source, setSource] = useState<RepoSource>({ kind: "checking" });

  useEffect(() => {
    const controller = new AbortController();
    const started = performance.now();
    fetch(
      `https://api.github.com/users/${snapshot.user}/repos?sort=pushed&per_page=30&type=owner`,
      { signal: controller.signal, headers: { Accept: "application/vnd.github+json" } },
    )
      .then((r): Promise<unknown> => (r.ok ? r.json() : Promise.reject(new Error(`GitHub answered ${r.status}`))))
      .then((body) => {
        const live = visible(parseRepos(body), snapshot.user);
        if (live.length === 0) {
          setSource({ kind: "snapshot", reason: "GitHub returned no repositories" });
          return;
        }
        setRepos(live);
        setSource({ kind: "live", ms: Math.round(performance.now() - started), at: Date.now() });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const refused = error instanceof Error && error.message.startsWith("GitHub answered");
        setSource({ kind: "snapshot", reason: refused ? error.message : "GitHub could not be reached" });
      });
    return () => controller.abort();
  }, [snapshot.user]);

  return { repos, source };
}

const monthYear = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" });

export function formatPushed(iso: string): string {
  return monthYear.format(new Date(iso));
}

export function hostAndPath(url: string): string {
  try {
    const u = new URL(url);
    return (u.host.replace(/^www\./, "") + u.pathname).replace(/\/$/, "");
  } catch {
    return url;
  }
}

/** Sets the straight quotes and apostrophes the data is typed with as typographic ones. */
export function typeset(text: string): string {
  return text
    .replace(/(^|[\s([{\u2014\u2013-])"/g, "$1\u201c")
    .replace(/"/g, "\u201d")
    .replace(/(^|[\s([{\u2014\u2013-])'/g, "$1\u2018")
    .replace(/'/g, "\u2019");
}

/** Present for screen readers only. */
const visuallyHidden: CSSProperties = {
  position: "absolute",
  inlineSize: 1,
  blockSize: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
};

/** "Jun 2024 – Present", with an en dash and no break inside either end. */
export function dateRange(start: string, end: string): string {
  return `${start.replace(/ /g, " ")} – ${end.replace(/ /g, " ")}`;
}

function CopyIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="5" y="5" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M11 2.5H3.5a1 1 0 0 0-1 1V11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8.5l3 3 7-7" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The command chip: the whole chip is the button, and its badge confirms the copy. */
export function CopyCommand({ command }: { command: string }) {
  const { copied, copy } = useCopy();
  return (
    <button type="button" className="chip" data-copied={copied || undefined} onClick={() => copy(command)}>
      <span className="chip-command">
        <span className="chip-dollar" aria-hidden="true">$ </span>
        {command}
      </span>
      <span className="chip-badge">
        {copied ? <CheckIcon /> : <CopyIcon />}
        {copied ? "copied" : "copy"}
      </span>
      {/* Empty until a copy happens, so a screen reader announces the result once. */}
      <span role="status" style={visuallyHidden}>
        {copied ? "Copied to the clipboard" : ""}
      </span>
    </button>
  );
}

/**
 * The accepted hero: optional prompt, two-line name with a block cursor, tagline, meta line with the
 * live local time, the ssh command as the main action, then the resume and email links.
 * Styled once in base.css, so it is the same in every variant.
 */
export function Hero({ data, prompt = true }: { data: PortfolioData; prompt?: boolean }) {
  const { identity } = data;
  const time = useHomeTime();
  const [first, ...rest] = identity.name.split(" ");
  const last = rest.join(" ");
  const longest = Math.max(first.length, last.length);
  const host = identity.domain.split(".").pop();
  const resume = resumePath(identity);
  const nameStyle: CSSVars = { "--name-len": longest };

  return (
    <section className="hero" id="top">
      {prompt && (
        <p className="hero-prompt" aria-hidden="true">
          <span className="hero-user">{identity.handle}</span>
          <span className="hero-at">@</span>
          <span className="hero-host">{host}</span>
          <span className="hero-at">:~$ </span>
          <span className="hero-cmd">whoami</span>
        </p>
      )}

      <h1 className="hero-name" style={nameStyle}>
        <span className="hero-line">{first}</span>{" "}
        <span className="hero-line">
          {last}
          <span className="hero-cursor" aria-hidden="true" />
        </span>
      </h1>

      <p className="hero-lead">{typeset(identity.tagline)}</p>

      <p className="hero-meta">
        <span>{identity.title}</span>
        <span className="hero-sep" aria-hidden="true"> / </span>
        <span>{identity.location}</span>
        <span className="hero-sep" aria-hidden="true"> / </span>
        {/* Holds its width before hydration so the line does not rewrap when the time arrives. */}
        <span className="hero-time" data-pending={time ? undefined : ""}>
          {time ?? "0:00 pm"} there now
        </span>
      </p>

      <div className="hero-actions">
        <CopyCommand command={`ssh ssh.${identity.domain}`} />
        <a className="hero-link" href={resume}>
          {resume.replace(/^\//, "")}
        </a>
        <a className="hero-link" href={`mailto:${identity.email}`}>
          {identity.email}
        </a>
      </div>
      <p className="hero-note">This site also runs in your terminal.</p>
    </section>
  );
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

/** True when the text names the skill as a whole word. Two-letter names such as Go match case. */
export function mentions(text: string, skill: string): boolean {
  const flags = skill.length <= 2 ? "" : "i";
  return new RegExp(`(^|[^A-Za-z0-9])${escapeRegExp(skill)}(?![A-Za-z0-9])`, flags).test(text);
}

/** The skills from data/skills.json that a piece of text names, in the order the data lists them. */
export function skillsIn(text: string, skills: Skills): string[] {
  return skills.groups.flatMap((g) => g.items).filter((s) => mentions(text, s));
}

export function resumePath(identity: PortfolioData["identity"]): string {
  return identity.resume_url ? new URL(identity.resume_url).pathname : "/resume.pdf";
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

/** One job or degree, placed on a commit graph. */
export interface Commit {
  id: string;
  kind: "job" | "school";
  title: string;
  role: string;
  when: string;
  place: string | null;
  body: string | null;
  start: number;
  end: number;
  /** True while the range is still open. */
  current: boolean;
  /** Achievements whose venue names this commit, shown the way git shows tags. */
  tags: AchievementItem[];
  /** 0 is the main line. 1 is a branch: a range that sits wholly inside another one. */
  lane: 0 | 1;
  used: string[];
}

/** Jobs and degrees as one history, newest first, with ranges inside other ranges on a branch. */
export function buildHistory(data: PortfolioData): { commits: Commit[]; untagged: AchievementItem[] } {
  const { experience, education, achievements, skills } = data;
  const tagged = new Set<string>();
  const commits: Commit[] = [
    ...experience.items.map((job) => {
      const tags = achievements.items.filter((a) => a.venue.toLowerCase().includes(job.company.toLowerCase()));
      for (const t of tags) tagged.add(t.title);
      return {
        id: `job-${slug(job.company)}`,
        kind: "job" as const,
        title: job.company,
        role: job.role,
        when: dateRange(job.start, job.end),
        place: job.location,
        body: job.description,
        start: monthNumber(job.start, "start"),
        end: monthNumber(job.end, "end"),
        current: !/\d{4}/.test(job.end),
        tags,
        lane: 0 as const,
        used: skillsIn(`${job.role} ${job.description}`, skills),
      };
    }),
    ...education.items.map((school) => ({
      id: `school-${slug(school.institution)}`,
      kind: "school" as const,
      title: school.institution,
      role: `${school.degree}, CGPA ${school.cgpa}`,
      when: dateRange(school.start, school.end),
      place: null,
      body: null,
      start: monthNumber(school.start, "start"),
      end: monthNumber(school.end, "end"),
      current: false,
      tags: [],
      lane: 0 as const,
      used: [],
    })),
  ].sort((a, b) => b.start - a.start);

  const history = commits.map((c) => ({
    ...c,
    lane: commits.some((o) => o !== c && o.start <= c.start && c.end <= o.end) ? (1 as const) : (0 as const),
  }));
  return { commits: history, untagged: achievements.items.filter((a) => !tagged.has(a.title)) };
}

const dayMonthYear = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** One sentence on where the repository list came from. */
export function describeSource(source: RepoSource, snapshot: RepoSnapshot): string {
  if (source.kind === "live") return `Live from the GitHub API, answered in ${source.ms} ms.`;
  const saved = `Saved copy from ${dayMonthYear.format(new Date(snapshot.fetched_at))}`;
  return source.kind === "checking" ? `${saved}. Asking GitHub for a newer one.` : `${saved}. ${source.reason}.`;
}

export function starLabel(count: number): string {
  return `${count} ${count === 1 ? "star" : "stars"}`;
}

/** The id of the section nearest the top of the viewport, for marking it in a nav. */
export function useActiveSection(ids: readonly string[]): string {
  const [active, setActive] = useState(ids[0] ?? "");
  const key = ids.join(" ");
  useEffect(() => {
    const list = key.split(" ");
    function update() {
      const line = window.innerHeight * 0.35;
      let current = list[0] ?? "";
      for (const id of list) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      // At the very bottom the last section may never reach the line, so it wins outright.
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      setActive(atEnd ? (list[list.length - 1] ?? current) : current);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [key]);
  return active;
}
