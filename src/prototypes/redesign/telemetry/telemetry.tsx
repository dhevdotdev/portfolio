"use client";

import { B612, DM_Mono } from "next/font/google";
import { useEffect, useId, useMemo, useState } from "react";
import {
  HOME,
  Hero,
  dateRange,
  formatHomeTime,
  formatPushed,
  hostAndPath,
  typeset,
  useRepoFeed,
  type CSSVars,
  type PortfolioData,
  type RepoSource,
} from "../shared";
import { daylight, sunAltitude } from "./sun";
import "./telemetry.css";

// B612 was drawn for aircraft cockpit displays: built to be read at a glance on an instrument.
const sans = B612({ subsets: ["latin"], weight: ["400", "700"], variable: "--vt-sans", display: "swap" });
const mono = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--vt-mono", display: "swap" });

const SHOWN_REPOS = 6;
const MINUTE = 60_000;
const DAY = 86_400_000;

const dayAndTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});
const dayOnly = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const wholeNumber = new Intl.NumberFormat("en");

/** "today", "3 days ago", "2 months ago": how long since a push. */
function ago(iso: string, now: number): string {
  const days = Math.floor((now - Date.parse(iso)) / DAY);
  if (days < 1) return "today";
  if (days < 45) return relative.format(-days, "day");
  if (days < 540) return relative.format(-Math.round(days / 30.44), "month");
  return relative.format(-Math.round(days / 365.25), "year");
}

/** A minute of the day as a clock time in the home zone. */
function clock(dayStart: number, minute: number): string {
  return formatHomeTime(new Date(dayStart + minute * MINUTE));
}

interface PageTimings {
  firstByte: number;
  domReady: number;
  loaded: number;
  requests: number;
  /** Bytes over the network, or null when everything came from the browser's cache. */
  transferred: number | null;
}

/** What the browser measured while loading this page. Null until the load has finished. */
function usePageTimings(): PageTimings | null {
  const [timings, setTimings] = useState<PageTimings | null>(null);

  useEffect(() => {
    let timer = 0;
    function read() {
      const [nav] = performance.getEntriesByType("navigation");
      if (!(nav instanceof PerformanceNavigationTiming)) return;
      if (nav.loadEventEnd === 0) {
        // The load event is still running; its end time is filled in once it returns.
        timer = window.setTimeout(read, 50);
        return;
      }
      const resources = performance
        .getEntriesByType("resource")
        .filter((entry): entry is PerformanceResourceTiming => entry instanceof PerformanceResourceTiming)
        .filter((entry) => entry.responseEnd <= nav.loadEventEnd);
      const bytes = nav.transferSize + resources.reduce((sum, entry) => sum + entry.transferSize, 0);
      setTimings({
        firstByte: Math.round(nav.responseStart),
        domReady: Math.round(nav.domContentLoadedEventEnd),
        loaded: Math.round(nav.loadEventEnd),
        requests: resources.length + 1,
        transferred: bytes > 0 ? bytes : null,
      });
    }
    if (document.readyState === "complete") read();
    else window.addEventListener("load", read, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("load", read);
    };
  }, []);

  return timings;
}

function feedLine(source: RepoSource, snapshotDate: string): { lamp: "ok" | "warn" | "wait"; state: string; detail: string } {
  if (source.kind === "live") {
    return { lamp: "ok", state: "Live", detail: `GitHub answered in ${wholeNumber.format(source.ms)} ms.` };
  }
  if (source.kind === "snapshot") {
    return { lamp: "warn", state: "Snapshot", detail: `${source.reason}. Showing the list saved on ${snapshotDate}.` };
  }
  return { lamp: "wait", state: "Checking", detail: `Asking GitHub. Showing the list saved on ${snapshotDate}.` };
}

function DaylightPanel({ now, city }: { now: number | null; city: string }) {
  const uid = useId();
  // The local date, as a day count: the curve is recomputed when it changes, not every tick.
  const dayKey = now === null ? null : Math.floor((now + HOME.utcOffsetMinutes * MINUTE) / DAY);
  const day = useMemo(
    () =>
      dayKey === null
        ? null
        : daylight(dayKey * DAY - HOME.utcOffsetMinutes * MINUTE, HOME.lat, HOME.lon, HOME.utcOffsetMinutes),
    [dayKey],
  );

  const altitude = now === null ? null : sunAltitude(now, HOME.lat, HOME.lon);
  const minute = now === null || day === null ? 0 : (now - day.start) / MINUTE;
  // The chart runs from midnight to midnight across, and from 90 degrees below to 90 above.
  const x = (minute / 1440) * 100;
  const y = altitude === null ? 50 : 50 - (altitude / 90) * 50;
  const curve =
    day === null
      ? ""
      : day.samples.map((alt, i) => `${i === 0 ? "M" : "L"}${((i * 10) / 14.4).toFixed(2)} ${(50 - (alt / 90) * 50).toFixed(2)}`).join("");
  // The same curve held at the horizon overnight, so only the daylight part encloses an area.
  const lit =
    day === null
      ? ""
      : day.samples.map((alt, i) => `L${((i * 10) / 14.4).toFixed(2)} ${(50 - (Math.max(alt, 0) / 90) * 50).toFixed(2)}`).join("");
  const markerStyle: CSSVars = { "--x": x.toFixed(2), "--y": y.toFixed(2) };
  const up = altitude !== null && altitude >= -0.833;
  const summary =
    now === null || day === null || altitude === null
      ? `Sun altitude over ${city} today`
      : `Sun altitude over ${city} today. Now ${formatHomeTime(new Date(now))}: the sun is ${Math.abs(Math.round(altitude))} degrees ${up ? "above" : "below"} the horizon.`;

  return (
    <section className="vt-panel vt-panel-wide" aria-labelledby={`${uid}-h`}>
      <h3 className="vt-label" id={`${uid}-h`}>
        Daylight in {city}
      </h3>
      <div className="vt-window">
        <div className="vt-chart" role="img" aria-label={summary}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {lit && <path className="vt-chart-day" d={`M0 50${lit}L100 50Z`} />}
            <line className="vt-chart-horizon" x1="0" y1="50" x2="100" y2="50" />
            {[25, 50, 75].map((tick) => (
              <line key={tick} className="vt-chart-tick" x1={tick} y1="0" x2={tick} y2="100" />
            ))}
            {curve && <path className="vt-chart-curve" d={curve} />}
          </svg>
          {now !== null && (
            <div className="vt-chart-now" style={markerStyle}>
              <span />
            </div>
          )}
        </div>
        <p className="vt-chart-axis" aria-hidden="true">
          <span>12 am</span>
          <span>6 am</span>
          <span>12 pm</span>
          <span>6 pm</span>
          <span>12 am</span>
        </p>
        <dl className="vt-readouts">
          <div>
            <dt>Local time</dt>
            <dd>{now === null ? "–" : formatHomeTime(new Date(now))}</dd>
          </div>
          <div>
            <dt>Sun altitude</dt>
            <dd>{altitude === null ? "–" : `${altitude < 0 ? "−" : ""}${Math.abs(altitude).toFixed(1)}°`}</dd>
          </div>
          <div>
            <dt>Sunrise</dt>
            <dd>{day === null || day.sunrise === null ? "–" : clock(day.start, day.sunrise)}</dd>
          </div>
          <div>
            <dt>Sunset</dt>
            <dd>{day === null || day.sunset === null ? "–" : clock(day.start, day.sunset)}</dd>
          </div>
        </dl>
      </div>
      <p className="vt-source">Worked out in your browser from the date and {city}&rsquo;s coordinates.</p>
    </section>
  );
}

export function TelemetryDirection({ data }: { data: PortfolioData }) {
  const uid = useId();
  const { identity, about, experience, education, achievements, skills, links } = data;
  const { repos, source } = useRepoFeed(data.snapshot);
  const timings = usePageTimings();
  const github = links.items.find((l) => l.icon === "github");
  // "Chennai, India" in the data; the panel names the city. HOME holds its coordinates.
  const city = identity.location.split(",")[0].trim();

  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 20_000);
    return () => window.clearInterval(id);
  }, []);

  const feed = feedLine(source, dayOnly.format(new Date(data.snapshot.fetched_at)));
  const newest = repos[0];
  const endpoints = [
    { label: "Email", url: `mailto:${identity.email}`, shown: identity.email },
    ...links.items.map((link) => ({ label: link.label, url: link.url, shown: hostAndPath(link.url) })),
  ];

  return (
    <div className={`vt ${sans.variable} ${mono.variable}`}>
      <a className="proto-skip" href="#vt-main">
        Skip to content
      </a>

      <main id="vt-main" className="vt-page" tabIndex={-1}>
        <Hero data={data} />

        <section className="vt-bank" aria-labelledby={`${uid}-live`}>
          <h2 id={`${uid}-live`} className="vt-bank-title">
            Readings
          </h2>

          <DaylightPanel now={now} city={city} />

          <section className="vt-panel" aria-labelledby={`${uid}-feed`}>
            <h3 className="vt-label" id={`${uid}-feed`}>
              Repository feed
            </h3>
            <div className="vt-window">
              <p className="vt-state" role="status">
                <span className="vt-lamp" data-lamp={feed.lamp} aria-hidden="true" />
                <strong>{feed.state}</strong>
              </p>
              <p className="vt-detail">{feed.detail}</p>
              <dl className="vt-readouts vt-readouts-stacked">
                <div>
                  <dt>Repositories</dt>
                  <dd>{repos.length}</dd>
                </div>
                {newest && (
                  <div>
                    <dt>Latest push</dt>
                    <dd>
                      {newest.name}, {now === null ? formatPushed(newest.pushed_at) : ago(newest.pushed_at, now)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
            <p className="vt-source">From api.github.com. A saved copy stands in when it refuses.</p>
          </section>

          <section className="vt-panel" aria-labelledby={`${uid}-page`}>
            <h3 className="vt-label" id={`${uid}-page`}>
              This page
            </h3>
            <div className="vt-window">
              <dl className="vt-readouts vt-readouts-stacked">
                <div>
                  <dt>First byte</dt>
                  <dd>{timings ? `${wholeNumber.format(timings.firstByte)} ms` : "–"}</dd>
                </div>
                <div>
                  <dt>Ready to use</dt>
                  <dd>{timings ? `${wholeNumber.format(timings.domReady)} ms` : "–"}</dd>
                </div>
                <div>
                  <dt>Fully loaded</dt>
                  <dd>{timings ? `${wholeNumber.format(timings.loaded)} ms` : "–"}</dd>
                </div>
                <div>
                  <dt>Requests</dt>
                  <dd>{timings ? timings.requests : "–"}</dd>
                </div>
                <div>
                  <dt>Downloaded</dt>
                  <dd>
                    {timings === null
                      ? "–"
                      : timings.transferred === null
                        ? "from cache"
                        : `${wholeNumber.format(Math.round(timings.transferred / 1000))} kB`}
                  </dd>
                </div>
                <div>
                  <dt>Built</dt>
                  <dd>{dayAndTime.format(new Date(data.builtAt))} UTC</dd>
                </div>
              </dl>
            </div>
            <p className="vt-source">Measured by your browser on this load. Content is built from data/*.json.</p>
          </section>
        </section>

        <section className="vt-section" aria-labelledby={`${uid}-about`}>
          <h2 id={`${uid}-about`}>About</h2>
          <div className="vt-prose">
            {about.paragraphs.map((p) => (
              <p key={p}>{typeset(p)}</p>
            ))}
          </div>
        </section>

        <section className="vt-section" aria-labelledby={`${uid}-work`}>
          <h2 id={`${uid}-work`}>Work</h2>
          <ol className="vt-entries">
            {experience.items.map((job) => (
              <li key={job.company}>
                <p className="vt-when">
                  {dateRange(job.start, job.end)}, {job.location}
                </p>
                <h3>{job.company}</h3>
                <p className="vt-role">{job.role}</p>
                <p className="vt-text">{typeset(job.description)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="vt-section" aria-labelledby={`${uid}-education`}>
          <h2 id={`${uid}-education`}>Education</h2>
          <ol className="vt-entries">
            {education.items.map((school) => (
              <li key={school.institution}>
                <p className="vt-when">
                  {dateRange(school.start, school.end)}, CGPA {school.cgpa}
                </p>
                <h3>{school.institution}</h3>
                <p className="vt-role">{school.degree}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="vt-section" aria-labelledby={`${uid}-notable`}>
          <h2 id={`${uid}-notable`}>Notable</h2>
          <ul className="vt-entries">
            {achievements.items.map((item) => (
              <li key={item.title}>
                <p className="vt-when">{item.type}</p>
                <h3 className="vt-long">
                  {item.url ? (
                    <a href={item.url} target="_blank" rel="noopener noreferrer">
                      {typeset(item.title)}
                    </a>
                  ) : (
                    typeset(item.title)
                  )}
                </h3>
                <p className="vt-role">{typeset(item.venue)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="vt-section" aria-labelledby={`${uid}-stack`}>
          <h2 id={`${uid}-stack`}>Stack</h2>
          <dl className="vt-table">
            {skills.groups.map((group) => (
              <div key={group.label}>
                <dt>{group.label}</dt>
                <dd>{group.items.join(", ")}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="vt-section" aria-labelledby={`${uid}-repos`}>
          <h2 id={`${uid}-repos`}>Repositories</h2>
          <div>
            <ul className="vt-repos">
              {repos.slice(0, SHOWN_REPOS).map((repo) => (
                <li key={repo.name}>
                  <h3>
                    <a href={repo.html_url} target="_blank" rel="noopener noreferrer">
                      {repo.name}
                    </a>
                  </h3>
                  <p className="vt-when">
                    {[repo.language, `pushed ${now === null ? formatPushed(repo.pushed_at) : ago(repo.pushed_at, now)}`]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                  {repo.description && <p className="vt-text">{typeset(repo.description)}</p>}
                </li>
              ))}
            </ul>
            {github && (
              <p className="vt-more">
                <a href={`${github.url}?tab=repositories`} target="_blank" rel="noopener noreferrer">
                  {repos.length > SHOWN_REPOS ? `All ${repos.length} repositories on GitHub` : "Repositories on GitHub"}
                </a>
              </p>
            )}
          </div>
        </section>

        <section className="vt-section" aria-labelledby={`${uid}-contact`}>
          <h2 id={`${uid}-contact`}>Contact</h2>
          <ul className="vt-endpoints">
            {endpoints.map((endpoint) => (
              <li key={endpoint.url}>
                <a
                  href={endpoint.url}
                  {...(endpoint.url.startsWith("mailto:") ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                >
                  <span className="vt-endpoint-name">{endpoint.label}</span>
                  <span className="vt-endpoint-address">{endpoint.shown}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
