"use client";

import { Courier_Prime, Sofia_Sans, Sofia_Sans_Extra_Condensed } from "next/font/google";
import { Fragment, useId } from "react";
import {
  Hero,
  dateRange,
  formatPushed,
  hostAndPath,
  typeset,
  useRepos,
  type PortfolioData,
} from "../shared";
import "./feature.css";

const display = Sofia_Sans_Extra_Condensed({
  subsets: ["latin"],
  variable: "--vf-display",
  display: "swap",
});
const text = Sofia_Sans({ subsets: ["latin"], variable: "--vf-text", display: "swap" });
const script = Courier_Prime({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--vf-script",
  display: "swap",
});

const SHOWN_REPOS = 6;

/** One half of a laurel wreath: leaves in pairs up an arc, the way festival laurels are drawn. */
function Laurel({ mirrored = false }: { mirrored?: boolean }) {
  const pairs = 9;
  const leaves: { x: number; y: number; angle: number; scale: number }[] = [];
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const theta = ((-58 + t * 116) * Math.PI) / 180;
    const x = 100 - 88 * Math.cos(theta);
    const y = 80 - 88 * Math.sin(theta);
    const tangent = (Math.atan2(-Math.cos(theta), Math.sin(theta)) * 180) / Math.PI;
    const scale = 1 - t * 0.28;
    if (i === pairs - 1) {
      leaves.push({ x, y, angle: tangent, scale });
    } else {
      leaves.push({ x, y, angle: tangent - 34, scale }, { x, y, angle: tangent + 30, scale: scale * 0.92 });
    }
  }
  const round = (n: number) => Math.round(n * 100) / 100;

  return (
    <svg
      className="vf-laurel"
      viewBox="0 0 64 160"
      aria-hidden="true"
      style={mirrored ? { transform: "scaleX(-1)" } : undefined}
    >
      <path
        d="M53.4 154.6A88 88 0 0 1 53.4 5.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {leaves.map((leaf, i) => (
        <path
          key={i}
          d="M0 0C6 -6.2 15 -6.2 22 0C15 6.2 6 6.2 0 0Z"
          fill="currentColor"
          transform={`translate(${round(leaf.x)} ${round(leaf.y)}) rotate(${round(leaf.angle)}) scale(${round(leaf.scale)})`}
        />
      ))}
    </svg>
  );
}

function year(text: string): string {
  return /\d{4}/.exec(text)?.[0] ?? text;
}

export function FeatureDirection({ data }: { data: PortfolioData }) {
  const uid = useId();
  const { identity, about, experience, education, achievements, skills, links } = data;
  const repos = useRepos(data.snapshot);
  const cue = identity.handle.toUpperCase();
  const github = links.items.find((l) => l.icon === "github");

  const credits = [
    ...experience.items.map((job) => ({
      key: job.company,
      year: year(job.start),
      title: job.company,
      role: job.role,
      facts: `${dateRange(job.start, job.end)}, ${job.location}`,
      body: job.description,
    })),
    ...education.items.map((school) => ({
      key: school.institution,
      year: year(school.start),
      title: school.institution,
      role: school.degree,
      facts: `${dateRange(school.start, school.end)}, CGPA ${school.cgpa}`,
      body: "",
    })),
  ];

  return (
    <div className={`vf ${display.variable} ${text.variable} ${script.variable}`}>
      <a className="proto-skip" href="#vf-main">
        Skip to content
      </a>

      <main id="vf-main" tabIndex={-1}>
        <div className="vf-wrap">
          <Hero data={data} />
        </div>

        <section className="vf-section" aria-labelledby={`${uid}-about`}>
          <h2 id={`${uid}-about`}>About</h2>
          <div className="vf-page">
            <p className="vf-page-number" aria-hidden="true">
              1.
            </p>
            <p className="vf-transition" aria-hidden="true">
              FADE IN:
            </p>
            {about.paragraphs.map((paragraph, i) => (
              <div className="vf-speech" key={paragraph}>
                <p className="vf-cue" aria-hidden="true">
                  {cue}
                  {i > 0 && " (CONT'D)"}
                </p>
                <p className="vf-line">{paragraph}</p>
              </div>
            ))}
            <p className="vf-transition vf-transition-out" aria-hidden="true">
              FADE OUT.
            </p>
          </div>
        </section>

        <section className="vf-section" aria-labelledby={`${uid}-work`}>
          <h2 id={`${uid}-work`}>Work</h2>
          <ol className="vf-credits">
            {credits.map((credit) => (
              <li key={credit.key}>
                <p className="vf-credit-year" aria-hidden="true">
                  {credit.year}
                </p>
                <div className="vf-credit-body">
                  <h3>{credit.title}</h3>
                  <p className="vf-credit-role">{credit.role}</p>
                  <p className="vf-credit-facts">{credit.facts}</p>
                  {credit.body && <p className="vf-credit-text">{typeset(credit.body)}</p>}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="vf-section" aria-labelledby={`${uid}-notable`}>
          <h2 id={`${uid}-notable`}>Notable</h2>
          <ul className="vf-laurels">
            {achievements.items.map((item) => (
              <li key={item.title}>
                <Laurel />
                <div className="vf-laurel-text">
                  <p className="vf-laurel-kind">{item.type}</p>
                  <h3>{typeset(item.title)}</h3>
                  <p className="vf-laurel-venue">{typeset(item.venue)}</p>
                  {item.url && (
                    <a href={item.url} target="_blank" rel="noopener noreferrer">
                      {item.type === "publication" ? "Read the paper" : "Open the link"}
                    </a>
                  )}
                </div>
                <Laurel mirrored />
              </li>
            ))}
          </ul>
        </section>

        <section className="vf-section vf-section-wide" aria-labelledby={`${uid}-stack`}>
          <h2 id={`${uid}-stack`}>Stack</h2>
          <dl className="vf-billing">
            {skills.groups.map((group) => (
              <div key={group.label}>
                {/* The spaces are the only places the block may wrap: between names, never inside one. */}
                <dt>{group.label}</dt>
                {group.items.map((item, i) => (
                  <Fragment key={item}>
                    {i > 0 && " "}
                    <dd>{item}</dd>
                  </Fragment>
                ))}{" "}
              </div>
            ))}
          </dl>
        </section>

        <section className="vf-section" aria-labelledby={`${uid}-repos`}>
          <h2 id={`${uid}-repos`}>Repositories</h2>
          <div>
            <ul className="vf-repos">
              {repos.slice(0, SHOWN_REPOS).map((repo) => (
                <li key={repo.name}>
                  <h3>
                    <a href={repo.html_url} target="_blank" rel="noopener noreferrer">
                      {repo.name.replace(/-/g, " ")}
                    </a>
                  </h3>
                  <p className="vf-repo-text">{repo.description && typeset(repo.description)}</p>
                  <p className="vf-repo-facts">
                    {[repo.language, `pushed ${formatPushed(repo.pushed_at)}`].filter(Boolean).join(", ")}
                  </p>
                </li>
              ))}
            </ul>
            {github && (
              <p className="vf-repos-more">
                <a href={`${github.url}?tab=repositories`} target="_blank" rel="noopener noreferrer">
                  {repos.length > SHOWN_REPOS ? `All ${repos.length} repositories on GitHub` : "Repositories on GitHub"}
                </a>
              </p>
            )}
          </div>
        </section>
      </main>

      <footer className="vf-end" aria-labelledby={`${uid}-contact`}>
        <div className="vf-wrap">
          <h2 id={`${uid}-contact`}>Contact</h2>
          <a className="vf-end-mail" href={`mailto:${identity.email}`}>
            {identity.email}
          </a>
          <ul className="vf-end-links">
            {links.items.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  {link.label}
                  <span>{hostAndPath(link.url)}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </footer>
    </div>
  );
}
