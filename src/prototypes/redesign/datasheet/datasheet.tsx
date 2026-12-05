"use client";

import { IBM_Plex_Mono, Sofia_Sans, Sofia_Sans_Extra_Condensed } from "next/font/google";
import { useId } from "react";
import {
  Hero,
  dateRange,
  formatPushed,
  hostAndPath,
  typeset,
  useRepos,
  type PortfolioData,
} from "../shared";
import "./datasheet.css";

const display = Sofia_Sans_Extra_Condensed({
  subsets: ["latin"],
  variable: "--vd-display",
  display: "swap",
});
const text = Sofia_Sans({ subsets: ["latin"], variable: "--vd-text", display: "swap" });
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--vd-mono",
  display: "swap",
});

const SHOWN_REPOS = 6;

const monthAndYear = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

function year(text: string): string {
  return /\d{4}/.exec(text)?.[0] ?? text;
}

export function DatasheetDirection({ data }: { data: PortfolioData }) {
  const uid = useId();
  const { identity, about, experience, education, achievements, skills, links } = data;
  const repos = useRepos(data.snapshot);
  const github = links.items.find((l) => l.icon === "github");
  const sshCommand = `ssh ssh.${identity.domain}`;

  const history = [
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
    <div className={`vd ${display.variable} ${text.variable} ${mono.variable}`}>
      <a className="proto-skip" href="#vd-main">
        Skip to content
      </a>

      <main id="vd-main" tabIndex={-1}>
        <div className="vd-wrap">
          <Hero data={data} />
        </div>

        <section className="vd-section" aria-labelledby={`${uid}-about`}>
          <h2 id={`${uid}-about`}>About</h2>
          <div className="vd-sheet">
            <p className="vd-sheet-head">
              <span>{identity.domain}</span>
              <span>Revised {monthAndYear.format(new Date(data.builtAt))}</span>
            </p>
            <div className="vd-sheet-body">
              {about.paragraphs.map((paragraph) => (
                <p key={paragraph}>{typeset(paragraph)}</p>
              ))}
            </div>
          </div>
        </section>

        <section className="vd-section" aria-labelledby={`${uid}-work`}>
          <h2 id={`${uid}-work`}>Work</h2>
          <ol className="vd-history">
            {history.map((entry) => (
              <li key={entry.key}>
                <p className="vd-entry-year" aria-hidden="true">
                  {entry.year}
                </p>
                <div className="vd-entry-body">
                  <h3>{entry.title}</h3>
                  <p className="vd-entry-role">{entry.role}</p>
                  <p className="vd-entry-facts">{entry.facts}</p>
                  {entry.body && <p className="vd-entry-text">{typeset(entry.body)}</p>}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="vd-section" aria-labelledby={`${uid}-notable`}>
          <h2 id={`${uid}-notable`}>Notable</h2>
          <ul className="vd-rows">
            {achievements.items.map((item) => (
              <li key={item.title}>
                <h3>{typeset(item.title)}</h3>
                <div>
                  <p className="vd-row-text">{typeset(item.venue)}</p>
                  <p className="vd-row-facts">{item.type}</p>
                  {item.url && (
                    <p className="vd-row-link">
                      <a href={item.url} target="_blank" rel="noopener noreferrer">
                        {item.type === "publication" ? "Read the paper" : "Open the link"}
                      </a>
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="vd-section" aria-labelledby={`${uid}-stack`}>
          <h2 id={`${uid}-stack`}>Stack</h2>
          <dl className="vd-rack">
            {skills.groups.map((group) => (
              <div key={group.label}>
                <dt>{group.label}</dt>
                <dd>
                  <ul>
                    {group.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="vd-section" aria-labelledby={`${uid}-site`}>
          <h2 id={`${uid}-site`}>This site</h2>
          {/* What the repository does: the Next.js export and the Go app in ssh/ both read data/*.json. */}
          <figure className="vd-diagram">
            <div className="vd-diagram-body">
              <div className="vd-block vd-block-source">
                Content
                <code>data/*.json</code>
              </div>
              <ul className="vd-paths">
                <li>
                  <span className="vd-arrow" aria-hidden="true" />
                  <div className="vd-block">
                    Next.js
                    <span>static export</span>
                  </div>
                  <span className="vd-arrow" aria-hidden="true" />
                  <a className="vd-block vd-block-out" href={`https://${identity.domain}`}>
                    Website
                    <span>{identity.domain}</span>
                  </a>
                </li>
                <li>
                  <span className="vd-arrow" aria-hidden="true" />
                  <div className="vd-block">
                    Go, Wish and Bubble Tea
                    <span>terminal app over SSH</span>
                  </div>
                  <span className="vd-arrow" aria-hidden="true" />
                  <div className="vd-block vd-block-out">
                    Terminal
                    <code>{sshCommand}</code>
                  </div>
                </li>
              </ul>
            </div>
            <figcaption>
              One set of JSON files feeds both the website and the terminal app, so the two never disagree.
            </figcaption>
          </figure>
        </section>

        <section className="vd-section" aria-labelledby={`${uid}-repos`}>
          <h2 id={`${uid}-repos`}>Repositories</h2>
          <div>
            <ul className="vd-rows">
              {repos.slice(0, SHOWN_REPOS).map((repo) => (
                <li key={repo.name}>
                  <h3>
                    <a href={repo.html_url} target="_blank" rel="noopener noreferrer">
                      {repo.name.replace(/-/g, " ")}
                    </a>
                  </h3>
                  <div>
                    <p className="vd-row-text">{repo.description && typeset(repo.description)}</p>
                    <p className="vd-row-facts">
                      {[repo.language, `pushed ${formatPushed(repo.pushed_at)}`].filter(Boolean).join(", ")}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            {github && (
              <p className="vd-more">
                <a href={`${github.url}?tab=repositories`} target="_blank" rel="noopener noreferrer">
                  {repos.length > SHOWN_REPOS ? `All ${repos.length} repositories on GitHub` : "Repositories on GitHub"}
                </a>
              </p>
            )}
          </div>
        </section>
      </main>

      <footer className="vd-end" aria-labelledby={`${uid}-contact`}>
        <div className="vd-wrap">
          <h2 id={`${uid}-contact`}>Contact</h2>
          <a className="vd-end-mail" href={`mailto:${identity.email}`}>
            {identity.email}
          </a>
          <ul className="vd-end-links">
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
