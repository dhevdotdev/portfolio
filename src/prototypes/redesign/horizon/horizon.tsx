"use client";

import { DM_Mono, Newsreader } from "next/font/google";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import {
  HOME,
  Hero,
  dateRange,
  formatHomeTime,
  formatPushed,
  hostAndPath,
  typeset,
  useRepos,
  type CSSVars,
  type PortfolioData,
} from "../shared";
import { altAz, applySky, skyAt, type SkyState } from "./sky";
import { STARS } from "./stars";
import "./horizon.css";

const serif = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  variable: "--vh-serif",
  display: "swap",
});
const mono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--vh-mono",
  display: "swap",
});

const SHOWN_REPOS = 6;
const RAD = Math.PI / 180;
const MINUTES = 1440;
/** Chennai keeps UTC+5:30 all year. */
const HOME_OFFSET_MINUTES = 330;

function minuteOfDay(ms: number): number {
  return Math.floor((((ms / 60_000 + HOME_OFFSET_MINUTES) % MINUTES) + MINUTES) % MINUTES);
}

/** Sets the palette before first paint on a server-rendered page, so the theme never flashes. */
const PAINT_FIRST = `(${applySky.toString()})(document.currentScript.parentElement,(${skyAt.toString()})(Date.now()))`;

interface View {
  width: number;
  height: number;
  /** Pixels per unit of the stereographic projection. */
  scale: number;
}

/**
 * Looks due east from Chennai, over the Bay of Bengal. A stereographic projection centred on the
 * horizon keeps the horizon a straight line and constellations their true shape.
 */
function project(alt: number, az: number, view: View) {
  const a = alt * RAD;
  const z = az * RAD;
  const east = Math.cos(a) * Math.sin(z);
  const north = Math.cos(a) * Math.cos(z);
  const k = 2 / (1 + east);
  return {
    x: view.width / 2 - view.scale * k * north,
    y: view.height - view.scale * k * Math.sin(a),
    ahead: east > -0.2,
  };
}

function starColour(bv: number): string {
  if (bv < 0.15) return "200,216,255";
  if (bv < 0.5) return "240,244,255";
  if (bv < 0.9) return "255,240,220";
  if (bv < 1.3) return "255,214,170";
  return "255,188,140";
}

function drawSky(canvas: HTMLCanvasElement, sky: SkyState, view: View): { sunX: number | null } {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(view.width * dpr);
  const h = Math.round(view.height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return { sunX: null };
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, view.width, view.height);

  const unit = Math.max(0.85, Math.min(1.3, view.scale / 700));
  for (let i = 0; i < STARS.length; i += 4) {
    const mag = STARS[i + 2];
    // The catalogue is sorted brightest first.
    if (mag > sky.limitMag) break;
    const at = altAz(STARS[i], STARS[i + 1], sky.lst, HOME.lat);
    if (at.alt <= 0) continue;
    const p = project(at.alt, at.az, view);
    if (!p.ahead || p.x < -4 || p.x > view.width + 4 || p.y < -4) continue;

    const emerging = Math.min(1, (sky.limitMag - mag) / 1.6 + 0.12);
    const haze = Math.min(1, at.alt / 9);
    const alpha = emerging * haze * Math.max(0.4, Math.min(1, 1.05 - mag * 0.13));
    const radius = Math.max(0.5, 2.3 - 0.4 * mag) * unit;
    const rgb = starColour(STARS[i + 3]);

    if (mag < 1.6) {
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius * 5);
      glow.addColorStop(0, `rgba(${rgb},${alpha * 0.32})`);
      glow.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(${rgb},${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  if (sky.sunAlt < -1.2) return { sunX: null };
  const sun = project(sky.sunAlt, sky.sunAz, view);
  if (!sun.ahead || sun.x < -200 || sun.x > view.width + 200 || sun.y < -200) return { sunX: null };

  // Drawn about three times its true half-degree, as every sky app does, so it reads as a disc.
  // Near the horizon it is orange and soft; by mid-morning it is white and too bright to look at.
  const disc = Math.max(9, view.scale * 0.017);
  const rise = Math.max(0, Math.min(1, sky.sunAlt / 9));
  const lerp = (from: number, to: number) => Math.round(from + (to - from) * rise);
  const core = `${lerp(255, 255)},${lerp(134, 251)},${lerp(72, 236)}`;
  const halo = `${lerp(255, 255)},${lerp(160, 246)},${lerp(92, 220)}`;
  const glow = ctx.createRadialGradient(sun.x, sun.y, disc * 0.6, sun.x, sun.y, disc * 11);
  glow.addColorStop(0, `rgba(${halo},0.8)`);
  glow.addColorStop(0.22, `rgba(${halo},0.32)`);
  glow.addColorStop(1, `rgba(${halo},0)`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sun.x, sun.y, disc * 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgb(${core})`;
  ctx.beginPath();
  ctx.arc(sun.x, sun.y, disc, 0, Math.PI * 2);
  ctx.fill();
  return { sunX: sun.x };
}

export function HorizonDirection({ data }: { data: PortfolioData }) {
  const uid = useId();
  const { identity, about, experience, education, achievements, skills, links } = data;
  const repos = useRepos(data.snapshot);
  const github = links.items.find((l) => l.icon === "github");
  // "Chennai, India" in the data; the readout names the city. HOME holds its coordinates.
  const city = identity.location.split(",")[0].trim();

  const rootRef = useRef<HTMLDivElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);

  const [now, setNow] = useState<number | null>(null);
  /** Minute of the Chennai day the reader has dragged to, or null to follow the clock. */
  const [preview, setPreview] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  /** True once the reader has scrolled into the page, where the dial's hint would only repeat itself. */
  const [reading, setReading] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const onScroll = () => setReading(window.scrollY > 120);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 20_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const el = skyRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setSize({ width: el.clientWidth, height: el.clientHeight }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const liveMinute = now === null ? 0 : minuteOfDay(now);
  const shownMinute = preview ?? liveMinute;
  const at = now === null ? null : now + (shownMinute - liveMinute) * 60_000;

  useLayoutEffect(() => {
    const root = rootRef.current;
    const el = skyRef.current;
    if (!root || !el) return;
    const sky = skyAt(at ?? Date.now());
    applySky(root, sky);

    const width = el.clientWidth;
    const height = el.clientHeight;
    if (width === 0 || height === 0) return;
    // A portrait screen sees a taller slice of sky, so more of it fits.
    const topAltitude = width < height ? 66 : 58;
    const view: View = { width, height, scale: height / (2 * Math.tan((topAltitude / 2) * RAD)) };

    let sunX: number | null = null;
    for (const canvas of [backRef.current, frontRef.current]) {
      if (canvas) sunX = drawSky(canvas, sky, view).sunX;
    }
    const glitter = sunX === null ? 0 : Math.max(0, Math.min(1, (26 - sky.sunAlt) / 22));
    root.style.setProperty("--sun-x", `${sunX ?? -999}px`);
    root.style.setProperty("--glitter", glitter.toFixed(2));
  }, [at, size]);

  const dialStyle: CSSVars = { "--dial": shownMinute / (MINUTES - 1) };
  const shownTime = at === null ? "" : formatHomeTime(new Date(at));

  return (
    <div ref={rootRef} className={`vh ${serif.variable} ${mono.variable}`} suppressHydrationWarning>
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: PAINT_FIRST }} />
      <a className="proto-skip" href="#vh-main">
        Skip to content
      </a>

      <div className="vh-sky" ref={skyRef} aria-hidden="true" />
      <canvas className="vh-stars" ref={backRef} aria-hidden="true" />

      <main id="vh-main" className="vh-page" tabIndex={-1}>
        <Hero data={data} />

        <section className="vh-section" aria-labelledby={`${uid}-about`}>
          <h2 id={`${uid}-about`}>About</h2>
          <div className="vh-prose">
            {about.paragraphs.map((p) => (
              <p key={p}>{typeset(p)}</p>
            ))}
          </div>
        </section>

        <section className="vh-section" aria-labelledby={`${uid}-work`}>
          <h2 id={`${uid}-work`}>Work</h2>
          <ol className="vh-entries">
            {experience.items.map((job) => (
              <li key={job.company}>
                <h3>{job.company}</h3>
                <p className="vh-role">{job.role}</p>
                <p className="vh-when">
                  {dateRange(job.start, job.end)}, {job.location}
                </p>
                <p className="vh-text">{typeset(job.description)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="vh-section" aria-labelledby={`${uid}-education`}>
          <h2 id={`${uid}-education`}>Education</h2>
          <ol className="vh-entries">
            {education.items.map((school) => (
              <li key={school.institution}>
                <h3>{school.institution}</h3>
                <p className="vh-role">{school.degree}</p>
                <p className="vh-when">
                  {dateRange(school.start, school.end)}, CGPA {school.cgpa}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section className="vh-section" aria-labelledby={`${uid}-notable`}>
          <h2 id={`${uid}-notable`}>Notable</h2>
          <ul className="vh-entries">
            {achievements.items.map((item) => (
              <li key={item.title}>
                <h3 className="vh-long">
                  {item.url ? (
                    <a href={item.url} target="_blank" rel="noopener noreferrer">
                      {typeset(item.title)}
                    </a>
                  ) : (
                    typeset(item.title)
                  )}
                </h3>
                <p className="vh-role">{typeset(item.venue)}</p>
                <p className="vh-when">{item.type}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="vh-section" aria-labelledby={`${uid}-stack`}>
          <h2 id={`${uid}-stack`}>Stack</h2>
          <dl className="vh-stack">
            {skills.groups.map((group) => (
              <div key={group.label}>
                <dt>{group.label}</dt>
                <dd>{group.items.join(", ")}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="vh-section" aria-labelledby={`${uid}-repos`}>
          <h2 id={`${uid}-repos`}>Repositories</h2>
          <div>
            <ul className="vh-entries vh-repos">
              {repos.slice(0, SHOWN_REPOS).map((repo) => (
                <li key={repo.name}>
                  <h3>
                    <a href={repo.html_url} target="_blank" rel="noopener noreferrer">
                      {repo.name}
                    </a>
                  </h3>
                  {repo.description && <p className="vh-text">{typeset(repo.description)}</p>}
                  <p className="vh-when">
                    {[repo.language, `pushed ${formatPushed(repo.pushed_at)}`].filter(Boolean).join(", ")}
                  </p>
                </li>
              ))}
            </ul>
            {github && (
              <p className="vh-more">
                <a href={`${github.url}?tab=repositories`} target="_blank" rel="noopener noreferrer">
                  {repos.length > SHOWN_REPOS ? `All ${repos.length} repositories on GitHub` : "Repositories on GitHub"}
                </a>
              </p>
            )}
          </div>
        </section>

        <section className="vh-section" aria-labelledby={`${uid}-contact`}>
          <h2 id={`${uid}-contact`}>Contact</h2>
          <div>
            <a className="vh-mail" href={`mailto:${identity.email}`}>
              {identity.email}
            </a>
            <ul className="vh-links">
              {links.items.map((link) => (
                <li key={link.url}>
                  <a href={link.url} target="_blank" rel="noopener noreferrer">
                    {link.label}
                  </a>
                  <span>{hostAndPath(link.url)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <div className="vh-haze" aria-hidden="true" />
      <canvas className="vh-stars vh-stars-front" ref={frontRef} aria-hidden="true" />
      <div className="vh-sea" aria-hidden="true">
        <span className="vh-glitter" />
      </div>

      <div className="vh-dial" style={dialStyle} data-ready={now === null ? undefined : ""}>
        <div className="vh-dial-readout">
          <output htmlFor={`${uid}-dial`}>
            {shownTime} in {city}
          </output>
          {preview === null ? (
            !touched && (
              <span className="vh-dial-hint" data-quiet={reading ? "" : undefined}>
                Drag the dot to change the hour
              </span>
            )
          ) : (
            <button type="button" onClick={() => setPreview(null)}>
              Return to now
            </button>
          )}
        </div>
        <input
          id={`${uid}-dial`}
          type="range"
          min={0}
          max={MINUTES - 1}
          step={1}
          value={shownMinute}
          onChange={(e) => {
            setTouched(true);
            setPreview(Number(e.target.value));
          }}
          aria-label={`Hour of the day in ${city}`}
          aria-valuetext={`${shownTime} in ${city}`}
        />
      </div>
    </div>
  );
}
