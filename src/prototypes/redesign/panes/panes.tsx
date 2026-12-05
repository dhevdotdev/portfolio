"use client";

import { fontVars } from "../fonts";
import { Palette, PaletteTrigger } from "../palette";
import {
  CopyCommand,
  Hero,
  dateRange,
  describeSource,
  formatPushed,
  hostAndPath,
  resumePath,
  skillsIn,
  slug,
  typeset,
  useActiveSection,
  useHomeTime,
  useRepoFeed,
  type PortfolioData,
} from "../shared";
import "../base.css";
import "./panes.css";

const SECTIONS = [
  { id: "about", label: "About" },
  { id: "work", label: "Work" },
  { id: "repositories", label: "Repositories" },
  { id: "stack", label: "Stack" },
  { id: "education", label: "Education" },
  { id: "notable", label: "Notable" },
  { id: "contact", label: "Contact" },
] as const;

/**
 * Variant: Panes. The page below the hero is one tmux window: a status bar that follows
 * the scroll, and edge-to-edge panes split by single lines. The page scrolls; no pane does.
 */
export function PanesVariant({ data }: { data: PortfolioData }) {
  const { identity, about, experience, education, achievements, skills, links } = data;
  const { repos, source } = useRepoFeed(data.snapshot);
  const active = useActiveSection(SECTIONS.map((s) => s.id));
  const time = useHomeTime();
  const city = identity.location.split(",")[0];

  return (
    <div className={`v vp ${fontVars}`}>
      <a className="proto-skip" href="#about">
        Skip to the content
      </a>
      <header className="v-wrap">
        <Hero data={data} />
      </header>

      <nav className="vp-status" aria-label="Sections">
        <span className="vp-session" aria-hidden="true">
          [{identity.handle}]
        </span>
        <ol>
          {SECTIONS.map((s, i) => (
            <li key={s.id}>
              <a href={`#${s.id}`} aria-current={active === s.id ? "location" : undefined}>
                <span aria-hidden="true">{i}:</span>
                {s.label.toLowerCase()}
                <span className="vp-flag" aria-hidden="true">
                  {active === s.id ? "*" : ""}
                </span>
              </a>
            </li>
          ))}
        </ol>
        <PaletteTrigger className="vp-status-search" />
        <span className="vp-clock" data-pending={time ? undefined : ""}>
          {city} {time ?? "0:00 pm"}
        </span>
      </nav>

      <main className="vp-grid">
        <section id="about" className="vp-pane vp-about" tabIndex={-1} aria-labelledby="vp-h-about">
          <h2 id="vp-h-about">about</h2>
          <div className="vp-prose">
            {about.paragraphs.map((p) => (
              <p key={p}>{typeset(p)}</p>
            ))}
          </div>
        </section>

        <section id="work" className="vp-pane vp-work" tabIndex={-1} aria-labelledby="vp-h-work">
          <h2 id="vp-h-work">work</h2>
          {experience.items.map((job) => {
            const used = skillsIn(`${job.role} ${job.description}`, skills);
            return (
              <article key={job.company} id={`job-${slug(job.company)}`} tabIndex={-1} className="vp-job">
                <p className="vp-meta">
                  <span className="vp-when">{dateRange(job.start, job.end)}</span>
                  <span>{job.location}</span>
                </p>
                <h3>{job.company}</h3>
                <p className="vp-role">{job.role}</p>
                <p className="vp-desc">{typeset(job.description)}</p>
                {used.length > 0 && <p className="vp-used">{used.join(", ")}</p>}
              </article>
            );
          })}
        </section>

        <section
          id="repositories"
          className="vp-pane vp-repos"
          tabIndex={-1}
          aria-labelledby="vp-h-repositories"
        >
          <h2 id="vp-h-repositories">repositories</h2>
          <p className="vp-source">{describeSource(source, data.snapshot)}</p>
          <ul className="vp-repo-list">
            {repos.map((repo) => (
              <li key={repo.name}>
                <a className="vp-repo" href={repo.html_url} target="_blank" rel="noopener noreferrer">
                  {repo.name}
                </a>
                <span className="vp-repo-facts">
                  {[repo.language, formatPushed(repo.pushed_at)].filter(Boolean).join(", ")}
                </span>
                <span className="vp-what">
                  {repo.description ? typeset(repo.description) : ""}
                  {repo.homepage && (
                    <>
                      {" "}
                      <a href={repo.homepage} target="_blank" rel="noopener noreferrer">
                        {hostAndPath(repo.homepage)}
                      </a>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section id="stack" className="vp-pane vp-stack" tabIndex={-1} aria-labelledby="vp-h-stack">
          <h2 id="vp-h-stack">stack</h2>
          <dl>
            {skills.groups.map((group) => (
              <div key={group.label}>
                <dt>{group.label}</dt>
                <dd>
                  {group.items.map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section
          id="education"
          className="vp-pane vp-education"
          tabIndex={-1}
          aria-labelledby="vp-h-education"
        >
          <h2 id="vp-h-education">education</h2>
          {education.items.map((school) => (
            <article key={school.institution} className="vp-small">
              <p className="vp-meta">
                <span className="vp-when">{dateRange(school.start, school.end)}</span>
              </p>
              <h3>{school.institution}</h3>
              <p className="vp-role">
                {school.degree}, CGPA {school.cgpa}
              </p>
            </article>
          ))}
        </section>

        <section id="notable" className="vp-pane vp-notable" tabIndex={-1} aria-labelledby="vp-h-notable">
          <h2 id="vp-h-notable">notable</h2>
          {achievements.items.map((item) => (
            <article key={item.title} className="vp-small">
              <p className="vp-meta">
                <span className="vp-when">{item.type}</span>
              </p>
              <h3>
                {item.url ? (
                  <a href={item.url} target="_blank" rel="noopener noreferrer">
                    {typeset(item.title)}
                  </a>
                ) : (
                  typeset(item.title)
                )}
              </h3>
              <p className="vp-role">{item.venue}</p>
            </article>
          ))}
        </section>

        <section id="contact" className="vp-pane vp-contact" tabIndex={-1} aria-labelledby="vp-h-contact">
          <h2 id="vp-h-contact">contact</h2>
          <p className="vp-email">
            <a href={`mailto:${identity.email}`}>{identity.email}</a>
          </p>
          <CopyCommand command={`ssh ssh.${identity.domain}`} />
          <ul className="v-links">
            <li>
              <a href={resumePath(identity)}>Resume</a>
            </li>
            {links.items.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <Palette data={data} repos={repos} sections={SECTIONS} />
    </div>
  );
}
