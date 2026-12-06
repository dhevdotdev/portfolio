"use client";

import type { ReactNode } from "react";
import type { CareerAxis } from "../ref/a";
import { Section, Title, personalLinks } from "../ref/kit";
import { typeset, type CSSVars, type PortfolioData } from "../shared";
import { dayNumber, type Anime } from "./anime-data";
import "./life.css";

/*
 * Life outside work, in the marks Trace already uses: spans and lines on a ruled time axis.
 * Only the anime list can be drawn, because AniList's API is public. Trakt and Hardcover need
 * keys, so films and books are links to where they are kept.
 */

/** What each account keeps, by the icon its link carries in data/links.json. */
const KEPT: Record<string, { name: string; kind: string; phrase: RegExp }> = {
  trakt: { name: "Trakt", kind: "Films and shows", phrase: /\bart films\b|\bfilms\b/i },
  anilist: { name: "AniList", kind: "Anime", phrase: /\banime\b/i },
  hardcover: { name: "Hardcover", kind: "Books", phrase: /\bbooks\b|\breading\b/i },
};

export interface Pastime {
  icon: string;
  /** The service: Trakt, AniList, Hardcover. */
  name: string;
  /** What it keeps: films and shows, anime, books. */
  kind: string;
  url: string;
  /** How the About text would name it, for linking the words themselves. */
  phrase: RegExp | null;
}

/** The personal links, each with what it is a record of. The one that can be drawn comes first. */
export function pastimes(data: PortfolioData): Pastime[] {
  return personalLinks(data.links.items)
    .map((link) => {
      const kept = KEPT[link.icon];
      return {
        icon: link.icon,
        url: link.url,
        name: kept?.name ?? link.label,
        kind: kept?.kind ?? link.label,
        phrase: kept?.phrase ?? null,
      };
    })
    .sort((a, b) => Number(b.icon === "anilist") - Number(a.icon === "anilist"));
}

/** A paragraph with the first mention of each pastime linked to where it is kept. */
export function linked(text: string, list: Pastime[]): ReactNode[] {
  const hits = list
    .flatMap((pastime) => {
      const found = pastime.phrase?.exec(text);
      return found ? [{ pastime, at: found.index, words: found[0] }] : [];
    })
    .sort((a, b) => a.at - b.at);
  const out: ReactNode[] = [];
  let done = 0;
  for (const { pastime, at, words } of hits) {
    if (at < done) continue;
    out.push(text.slice(done, at));
    out.push(
      <a key={pastime.url} className="lf-inline" href={pastime.url} target="_blank" rel="noopener noreferrer">
        {words}
        <span className="v-visually-hidden"> on {pastime.name}</span>
      </a>,
    );
    done = at + words.length;
  }
  out.push(text.slice(done));
  return out;
}

/** About, with the films and the anime it mentions linked to the lists themselves. */
export function AboutLinked({ data }: { data: PortfolioData }) {
  const list = pastimes(data);
  return (
    <Section id="about" title="About">
      <div className="rf-prose">
        {data.about.paragraphs.map((p) => (
          <p key={p}>{linked(typeset(p), list)}</p>
        ))}
      </div>
    </Section>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "23 Oct 2026" from an ISO day. Set by hand, so the server and every browser agree on it. */
export function shortDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

function grouped(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

interface YearRow {
  title: string;
  url: string;
  /** Where the span starts along the axis, and how much of it it covers. Both 0 to 1. */
  at: number;
  len: number;
  /** Days from start to finish, counting both. Null when no start was recorded. */
  days: number | null;
  /** Still being watched: the span runs to now. */
  open: boolean;
  /** Started before the axis does. */
  early: boolean;
  spoken: string;
  order: number;
}

/**
 * The titles finished since the first of the month a year back, and any still being watched,
 * as spans from the day each was started to the day it was finished. The newest `limit` are
 * kept, then set out in the order they were started, the way a trace lists its spans.
 */
function animeYear(anime: Anime, now: number, limit: number) {
  const today = dayNumber(now);
  const date = new Date(now);
  const from = dayNumber(Date.UTC(date.getUTCFullYear() - 1, date.getUTCMonth(), 1));
  const length = today - from + 1;

  const recent = anime.dated.filter((t) => t.finished === null || dayNumber(t.finished) >= from);
  const rows: YearRow[] = recent
    .slice(0, limit)
    .map((t) => {
      // A finish logged in a time zone ahead of UTC can be a day past "today".
      const end = Math.min(t.finished ? dayNumber(t.finished) : today, today);
      const start = t.started ? Math.min(dayNumber(t.started), end) : null;
      const drawnFrom = Math.max(start ?? end, from);
      const spoken = t.finished
        ? start === null
          ? `finished ${shortDay(t.finished)}`
          : `${shortDay(t.started ?? t.finished)} to ${shortDay(t.finished)}`
        : `started ${shortDay(t.started ?? "")}, still watching`;
      return {
        title: t.title,
        url: t.url,
        at: (drawnFrom - from) / length,
        len: (end - drawnFrom + 1) / length,
        days: start === null ? null : end - start + 1,
        open: t.finished === null,
        early: start !== null && start < from,
        spoken,
        order: start ?? end,
      };
    })
    .sort((a, b) => a.order - b.order);

  const months: { label: string; at: number }[] = [];
  for (let m = 0; ; m += 1) {
    const first = Date.UTC(date.getUTCFullYear() - 1, date.getUTCMonth() + m, 1);
    const day = dayNumber(first);
    if (day > today) break;
    months.push({ label: MONTHS[new Date(first).getUTCMonth()], at: (day - from) / length });
  }

  const start = new Date(from * 86_400_000);
  return {
    rows,
    months,
    total: recent.length,
    since: `${MONTHS[start.getUTCMonth()]} ${start.getUTCFullYear()}`,
  };
}

/**
 * A year of anime, to scale: one span per title, from the day it was started to the day it was
 * finished, on a ruled axis of months. A title binged over a weekend is a sliver and one followed
 * week by week runs most of the chart. Renders nothing when the year holds no dated title.
 */
export function AnimeYear({ anime, now, limit = 10 }: { anime: Anime; now: number; limit?: number }) {
  const { rows, months, total, since } = animeYear(anime, now, limit);
  if (rows.length === 0) return null;

  // A rule at the first of every month. Months differ in length, so each rule is placed.
  const rules = months.map((m) => `linear-gradient(var(--surface0), var(--surface0)) ${m.at * 100}% 0 / 1px 100% no-repeat`);
  const chart: CSSVars = { "--rules": rules.join(", ") };
  const notes = [
    rows.some((r) => r.days === null) && "A thin line is a title logged with only the day it was finished.",
    rows.some((r) => r.early) && `A faded start began before ${since}.`,
    total > rows.length && `These are the ${rows.length} most recent of ${total}.`,
  ].filter(Boolean);

  return (
    <figure className="lf-year">
      <figcaption>Anime, {since} to now, to scale</figcaption>
      <div className="lf-year-chart" style={chart}>
        <p className="lf-year-axis" aria-hidden="true">
          {months.map((m, i) => {
            // A month that starts just before now would sit under the "now" label.
            if (m.at > 0.88) return null;
            const tick: CSSVars = { "--at": m.at };
            return (
              <span key={`${m.label}${i}`} style={tick}>
                {m.label}
              </span>
            );
          })}
          <span className="lf-now">now</span>
        </p>
        <ol role="list">
          {rows.map((row) => {
            const span: CSSVars = { "--at": row.at, "--len": row.len };
            return (
              <li
                key={row.url}
                style={span}
                data-line={row.days === null || undefined}
                data-open={row.open || undefined}
                data-early={row.early || undefined}
              >
                <span className="lf-year-name">
                  <a href={row.url} target="_blank" rel="noopener noreferrer">
                    {row.title}
                  </a>
                  <span className="v-visually-hidden">, {row.spoken}</span>
                </span>
                <span className="lf-track" aria-hidden="true">
                  <span className="lf-span" />
                </span>
                <span className="lf-year-days">
                  {row.days !== null && `${row.days} ${row.days === 1 ? "day" : "days"}`}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      {notes.length > 0 && <p className="lf-legend">{notes.join(" ")}</p>}
    </figure>
  );
}

/** What the lines and numbers in the lane below mean, for the chart's legend. */
export const LANE_NOTE = "A line off the clock is one anime finished, and the number under a year counts them.";

/**
 * Life outside work as more rows on the career chart's own axis. The anime list is drawn as a
 * line for every title finished, on the day it was, with each year's count under it. What cannot
 * be drawn keeps its row and says where it is kept.
 */
export function OffClockLane({ axis, anime, list }: { axis: CareerAxis; anime: Anime | null; list: Pastime[] }) {
  if (list.length === 0) return null;
  return (
    <>
      <p className="ra-lane">Off the clock</p>
      <ul className="lf-lane" role="list">
        {list.map((pastime) => {
          const days = pastime.icon === "anilist" ? (anime?.dated ?? []).flatMap((t) => t.finished ?? []) : [];
          const marks = days.map((day) => axis.at(day)).filter((at) => at >= 0 && at <= 1);
          const byYear = axis.years
            .map((year) => ({ year, count: days.filter((day) => day.startsWith(`${year}-`)).length }))
            .filter((y) => y.count > 0);
          return (
            <li key={pastime.url}>
              <span className="ra-career-label">
                <span>{pastime.kind}</span>
                <span>
                  on{" "}
                  <a className="lf-quiet" href={pastime.url} target="_blank" rel="noopener noreferrer">
                    {pastime.name}
                  </a>
                </span>
              </span>
              {marks.length > 0 ? (
                <span className="ra-track lf-rug">
                  <span aria-hidden="true">
                    {marks.map((at, i) => {
                      const mark: CSSVars = { "--at": at };
                      return <i key={i} style={mark} />;
                    })}
                    {byYear.map(({ year, count }) => {
                      const place: CSSVars = { "--at": axis.at(`${year}-01-01`) };
                      return (
                        <b key={year} style={place}>
                          {count}
                        </b>
                      );
                    })}
                  </span>
                  <span className="v-visually-hidden">
                    Titles finished by year: {byYear.map((y) => `${y.count} in ${y.year}`).join(", ")}.
                  </span>
                </span>
              ) : (
                <span className="ra-track lf-undrawn">Not drawn here</span>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** What the anime list adds up to, in two sentences. */
function animeSums(anime: Anime): { lead: string; rest: string } {
  const days = Math.round(anime.minutes / 1440);
  const dropped = anime.dropped > 0 ? ` ${anime.dropped} were dropped along the way.` : "";
  return {
    lead: `${grouped(anime.titles)} titles so far, ${grouped(anime.finished)} of them finished`,
    rest: `That is ${grouped(anime.episodes)} episodes, or ${grouped(days)} days end to end.${dropped}`,
  };
}

/**
 * Each pastime as a record, set the way a job is: where it is kept on the left, what it is on
 * the right. The anime record carries what the list adds up to; the others have only their link.
 */
export function PastimeRecords({ list, anime }: { list: Pastime[]; anime: Anime | null }) {
  return list.map((pastime) => {
    const sums = pastime.icon === "anilist" && anime ? animeSums(anime) : null;
    return (
      <article className="rf-record" key={pastime.url}>
        <p className="rf-when">
          <span>{pastime.name}</span>
        </p>
        <div>
          <Title>{pastime.kind}</Title>
          {sums && <p className="rf-role">{sums.lead}</p>}
          {sums && <p className="rf-desc">{sums.rest}</p>}
          <p className="rf-more">
            <a className="rf-link" href={pastime.url} target="_blank" rel="noopener noreferrer">
              Open the {pastime.name} profile
            </a>
          </p>
        </div>
      </article>
    );
  });
}

/** The pastimes as one short list: what, then where it is kept. */
export function PastimeList({ list, anime }: { list: Pastime[]; anime: Anime | null }) {
  return (
    <dl className="rf-stack lf-kept">
      {list.map((pastime) => {
        const sums = pastime.icon === "anilist" && anime ? animeSums(anime) : null;
        return (
          <div key={pastime.url}>
            <dt>{pastime.kind.toLowerCase()}</dt>
            <dd>
              <a className="rf-link" href={pastime.url} target="_blank" rel="noopener noreferrer">
                {pastime.name}
              </a>
              {sums && <span>{sums.lead}</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
