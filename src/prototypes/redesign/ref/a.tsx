"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { dateRange, describeSource, monthNumber, useRepoFeed, type CSSVars, type PortfolioData } from "../shared";
import {
  Contact,
  Education,
  Jobs,
  Notable,
  RepoIndex,
  Section,
  Shell,
  SourceNote,
  StackSection,
  baseSections,
  isOpen,
} from "./kit";
import { AboutLinked } from "../life/life";
import "./a.css";

interface CareerSpan {
  key: string;
  name: string;
  when: string;
  /** Months since year 0. The end is exclusive, and "now" while the range is open. */
  start: number;
  end: number;
  open: boolean;
  /** A role inside the job above it. */
  child: boolean;
  /** Each end dated to the year only, so its month is not known and the bar fades there. */
  fadeStart: boolean;
  fadeEnd: boolean;
}

/** The degree, the jobs and the roles within them as spans, oldest first. */
function careerSpans(data: PortfolioData, now: number): CareerSpan[] {
  const range = (start: string, end: string) => ({
    start: monthNumber(start, "start"),
    end: isOpen(end) ? now : monthNumber(end, "end") + 1,
    open: isOpen(end),
    fadeStart: !/^[A-Za-z]{3}/.test(start),
    fadeEnd: !isOpen(end) && !/^[A-Za-z]{3}/.test(end),
    when: dateRange(start, end),
  });
  const groups: CareerSpan[][] = [
    ...data.education.items.map((school) => [
      { key: school.institution, name: school.degree, child: false, ...range(school.start, school.end) },
    ]),
    ...data.experience.items.map((job) => {
      const roles = (job.roles?.length ?? 0) > 1 ? (job.roles ?? []) : [];
      return [
        { key: job.company, name: job.company, child: false, ...range(job.start, job.end) },
        ...roles
          .map((role) => ({ key: `${job.company} ${role.title}`, name: role.title, child: true, ...range(role.start, role.end) }))
          .sort((a, b) => a.start - b.start),
      ];
    }),
  ];
  return groups.sort((a, b) => (a[0]?.start ?? 0) - (b[0]?.start ?? 0)).flat();
}

/** The chart's time axis, for anything else drawn on it. */
export interface CareerAxis {
  /** Where an ISO day falls along the chart: 0 at its left edge, 1 at now. */
  at: (day: string) => number;
  years: number[];
}

/**
 * The history drawn the way a tracer draws a request: one span per degree, job and role on a
 * shared time axis, to scale, so the promotion is the point where one span hands over to the
 * next. The spans draw in order the first time the chart scrolls into view; with reduced motion,
 * or no script, they are simply there. A lane, when given, is more rows on the same axis under
 * the spans, and the two groups are then named.
 */
export function CareerTrace({
  data,
  lane,
  laneNote,
}: {
  data: PortfolioData;
  lane?: (axis: CareerAxis) => ReactNode;
  /** What the lane's marks mean, added to the legend. */
  laneNote?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<"still" | "armed" | "played">("still");

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Already on screen when the page arrives: changing it now would be a jump, not a reveal.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.85) return;
    setState("armed");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setState("played");
        observer.disconnect();
      },
      { rootMargin: "0px 0px -20% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // "Now" is when the page was built, which is also when "Present" was last true.
  const built = new Date(data.builtAt);
  const now = built.getUTCFullYear() * 12 + built.getUTCMonth() + built.getUTCDate() / 31;
  const spans = careerSpans(data, now);
  if (spans.length === 0) return null;
  const from = Math.floor(Math.min(...spans.map((s) => s.start)) / 12) * 12;
  const length = now - from;
  const years: number[] = [];
  for (let year = from / 12; year * 12 <= now; year += 1) years.push(year);
  const axis: CSSVars = { "--year": `${(12 / length) * 100}%` };
  const shared: CareerAxis = {
    at: (day) => {
      const [y, m, d] = day.split("-").map(Number);
      return (y * 12 + (m - 1) + (d - 1) / 31 - from) / length;
    },
    years,
  };

  return (
    <figure className="ra-career" ref={ref} data-state={state}>
      <figcaption>{from / 12} to now, to scale</figcaption>
      <div className="ra-career-chart" style={axis}>
        <p className="ra-career-axis" aria-hidden="true">
          {years.map((year) => {
            const at = (year * 12 - from) / length;
            // A year that starts just before now would sit under the "now" label.
            if (at > 0.94) return null;
            const tick: CSSVars = { "--at": at };
            return (
              <span key={year} style={tick}>
                {year}
              </span>
            );
          })}
          <span className="ra-career-now">now</span>
        </p>
        {lane && <p className="ra-lane">On the clock</p>}
        <ol role="list">
          {spans.map((span, i) => {
            const bar: CSSVars = {
              "--i": i,
              "--at": (span.start - from) / length,
              "--len": (span.end - span.start) / length,
              "--fade": `${(12 / (span.end - span.start)) * 100}%`,
            };
            return (
              <li
                key={span.key}
                style={bar}
                data-child={span.child || undefined}
                data-open={span.open || undefined}
                data-fade-start={span.fadeStart || undefined}
                data-fade-end={span.fadeEnd || undefined}
              >
                <span className="ra-career-label">
                  <span>{span.name}</span>
                  <span>{span.when}</span>
                </span>
                <span className="ra-track" aria-hidden="true">
                  <span className="ra-career-bar" />
                </span>
              </li>
            );
          })}
        </ol>
        {lane?.(shared)}
      </div>
      {laneNote && (
        <p className="ra-legend" aria-hidden="true">
          {laneNote}
        </p>
      )}
    </figure>
  );
}

interface TraceSpan {
  name: string;
  start: number;
  end: number;
}

interface Trace {
  spans: TraceSpan[];
  /** When the last span ended, in ms from the start of navigation. */
  total: number;
  /** When the page finished loading. */
  loaded: number;
  firstPaint: number | null;
  htmlBytes: number | null;
}

/** The requests the page makes after it loads, each a span of its own. */
const APIS = [
  { name: "GitHub API", prefix: "https://api.github.com/" },
  { name: "AniList API", prefix: "https://graphql.anilist.co" },
];

/** This page's own load, from the browser's performance timeline. Null until it has finished. */
function readTrace(): Trace | null {
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (!nav || nav.loadEventEnd <= 0) return null;
  const spans: TraceSpan[] = [
    { name: "Connect", start: nav.domainLookupStart, end: nav.connectEnd },
    { name: "Server response", start: nav.requestStart, end: nav.responseStart },
    { name: "HTML download", start: nav.responseStart, end: nav.responseEnd },
    { name: "DOM ready", start: nav.responseEnd, end: nav.domContentLoadedEventEnd },
    { name: "Assets loaded", start: nav.domContentLoadedEventEnd, end: nav.loadEventEnd },
  ];
  // The first request to each API. One made long after the load belongs to a later view.
  const resources = performance.getEntriesByType("resource");
  for (const { name, prefix } of APIS) {
    const api = resources.find((e) => e.name.startsWith(prefix));
    if (api && api.startTime < nav.loadEventEnd * 3 + 2000) {
      spans.push({ name, start: api.startTime, end: api.startTime + api.duration });
    }
  }
  const paint = performance.getEntriesByName("first-contentful-paint")[0];
  return {
    spans,
    total: Math.max(...spans.map((s) => s.end)),
    loaded: nav.loadEventEnd,
    firstPaint: paint ? paint.startTime : null,
    htmlBytes: nav.transferSize || nav.encodedBodySize || null,
  };
}

function usePageTrace(): Trace | null {
  const [trace, setTrace] = useState<Trace | null>(null);
  useEffect(() => {
    let timer = 0;
    // loadEventEnd is only set once the load handlers have returned, so read a task later.
    const read = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setTrace(readTrace()), 0);
    };
    if (document.readyState === "complete") read();
    else window.addEventListener("load", read, { once: true });

    let observer: PerformanceObserver | undefined;
    try {
      observer = new PerformanceObserver((list) => {
        if (list.getEntries().some((e) => APIS.some((api) => e.name.startsWith(api.prefix)))) read();
      });
      observer.observe({ type: "resource", buffered: true });
    } catch {
      // No resource observer here: the trace keeps the page's own spans.
    }
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("load", read);
      observer?.disconnect();
    };
  }, []);
  return trace;
}

function ms(value: number): string {
  if (value <= 0) return "0 ms";
  if (value < 1) return "<1 ms";
  return value < 10_000 ? `${Math.round(value)} ms` : `${(value / 1000).toFixed(1)} s`;
}

/** Round steps along the time axis, about four of them. */
function axisStep(total: number): number {
  const rough = total / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((m) => m * power).find((step) => step >= rough) ?? rough;
}

/**
 * How this page reached this browser, drawn in the same spans as the history above it.
 * Nothing is rendered until the load has finished and been read.
 */
export function PageTrace() {
  const trace = usePageTrace();
  if (!trace || trace.total <= 0) return null;
  const { spans, total, loaded, firstPaint, htmlBytes } = trace;
  const step = axisStep(total);
  const ticks: number[] = [];
  // A label starts at its tick and runs right, so the last one stops short of the edge: at a
  // phone's width "1000 ms" set any further along would poke out of the page.
  for (let at = 0; at <= total * 0.8; at += step) ticks.push(at);
  const vars: CSSVars = { "--step": `${(step / total) * 100}%`, "--paint": (firstPaint ?? 0) / total };

  return (
    <footer className="rf-foot ra-trace" aria-labelledby="ra-h-trace">
      <div className="rf-head">
        <h2 id="ra-h-trace">This page load, traced</h2>
      </div>
      <p className="ra-trace-sum">
        <b>{ms(loaded)}</b>
        <span>
          From the first request to fully loaded, as your browser timed it
          {htmlBytes ? `, with ${(htmlBytes / 1024).toFixed(1)} kB of HTML` : ""}.
          {firstPaint !== null && (
            <>
              {" "}
              <span className="ra-paint">First paint at {ms(firstPaint)}.</span>
            </>
          )}
        </span>
      </p>
      <div className="ra-spans" style={vars} data-paint={firstPaint !== null || undefined}>
        <p className="ra-spans-axis" aria-hidden="true">
          {ticks.map((at) => {
            const tick: CSSVars = { "--at": at / total };
            return (
              <span key={at} style={tick}>
                {at === 0 ? "0" : ms(at)}
              </span>
            );
          })}
        </p>
        <ol role="list">
          {spans.map((span) => {
            const bar: CSSVars = { "--at": span.start / total, "--len": (span.end - span.start) / total };
            return (
              <li key={span.name}>
                <span className="ra-span-name">{span.name}</span>
                <span className="ra-track" aria-hidden="true">
                  <span className="ra-span" style={bar} />
                </span>
                <span className="ra-span-ms">{ms(span.end - span.start)}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </footer>
  );
}

/**
 * Trace, as accepted. Reference's records, with two things drawn as spans on a time axis:
 * the history that leads into Work, and the page's own load at the foot.
 */
export function RefTrace({ data }: { data: PortfolioData }) {
  const { repos, source } = useRepoFeed(data.snapshot);

  return (
    <Shell data={data} variant="a" sections={baseSections(data, repos.length)} repos={repos} footer={<PageTrace />}>
      <AboutLinked data={data} />

      <Section id="work" title="Work">
        <CareerTrace data={data} />
        <Jobs data={data} />
      </Section>

      <Education data={data} />
      <Notable items={data.achievements.items} />
      <StackSection data={data} />

      <Section
        id="repositories"
        title="Repositories"
        aside={<SourceNote live={source.kind === "live"}>{describeSource(source, data.snapshot)}</SourceNote>}
      >
        <RepoIndex repos={repos} />
      </Section>

      <Contact data={data} />
    </Shell>
  );
}
