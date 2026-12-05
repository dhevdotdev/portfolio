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
  useRepoFeed,
  type PortfolioData,
} from "../shared";
import "../base.css";
import "./reference.css";

/**
 * Variant: Reference. No shell or command metaphor. A sticky index beside the content,
 * and each kind of data set in the form that suits it: prose, records, a table.
 */
export function ReferenceVariant({ data }: { data: PortfolioData }) {
  const { identity, about, experience, education, achievements, skills, links } = data;
  const { repos, source } = useRepoFeed(data.snapshot);
  const sections = [
    { id: "about", label: "About", count: null },
    { id: "work", label: "Work", count: experience.items.length },
    { id: "education", label: "Education", count: education.items.length },
    { id: "notable", label: "Notable", count: achievements.items.length },
    { id: "stack", label: "Stack", count: skills.groups.reduce((n, g) => n + g.items.length, 0) },
    { id: "repositories", label: "Repositories", count: repos.length },
    { id: "contact", label: "Contact", count: null },
  ];
  const active = useActiveSection(sections.map((s) => s.id));
  const [lede, ...rest] = about.paragraphs;
  const resume = resumePath(identity);

  return (
    <div className={`v vr ${fontVars}`}>
      <a className="proto-skip" href="#about">
        Skip to the content
      </a>
      <header className="v-wrap">
        <Hero data={data} prompt={false} />
      </header>

      <div className="vr-layout v-wrap">
        <nav className="vr-rail" aria-label="Sections">
          <ol>
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} aria-current={active === s.id ? "location" : undefined}>
                  <span>{s.label}</span>
                  {s.count !== null && <span className="vr-rail-count">{s.count}</span>}
                </a>
              </li>
            ))}
          </ol>
          <PaletteTrigger />
        </nav>

        <main className="vr-main">
          <section id="about" tabIndex={-1} aria-labelledby="vr-h-about">
            <h2 id="vr-h-about">About</h2>
            {lede && <p className="vr-lede">{typeset(lede)}</p>}
            <div className="vr-prose">
              {rest.map((p) => (
                <p key={p}>{typeset(p)}</p>
              ))}
            </div>
          </section>

          <section id="work" tabIndex={-1} aria-labelledby="vr-h-work">
            <h2 id="vr-h-work">Work</h2>
            {experience.items.map((job) => {
              const used = skillsIn(`${job.role} ${job.description}`, skills);
              return (
                <article className="vr-record" key={job.company} id={`job-${slug(job.company)}`} tabIndex={-1}>
                  <p className="vr-when">
                    <span>{dateRange(job.start, job.end)}</span>
                    <span>{job.location}</span>
                  </p>
                  <div>
                    <h3>{job.company}</h3>
                    <p className="vr-role">{job.role}</p>
                    <p className="vr-desc">{typeset(job.description)}</p>
                    {used.length > 0 && (
                      <p className="vr-used">
                        <a href="#stack">Stack</a>
                        <span>{used.join(", ")}</span>
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </section>

          <section id="education" tabIndex={-1} aria-labelledby="vr-h-education">
            <h2 id="vr-h-education">Education</h2>
            {education.items.map((school) => (
              <article className="vr-record" key={school.institution}>
                <p className="vr-when">
                  <span>{dateRange(school.start, school.end)}</span>
                </p>
                <div>
                  <h3>{school.institution}</h3>
                  <p className="vr-role">{school.degree}</p>
                  <p className="vr-desc">CGPA {school.cgpa}</p>
                </div>
              </article>
            ))}
          </section>

          <section id="notable" tabIndex={-1} aria-labelledby="vr-h-notable">
            <h2 id="vr-h-notable">Notable</h2>
            {achievements.items.map((item) => (
              <article className="vr-record" key={item.title}>
                <p className="vr-when">
                  <span>{item.type}</span>
                </p>
                <div>
                  <h3 className="vr-long">{typeset(item.title)}</h3>
                  <p className="vr-desc">{item.venue}</p>
                  {item.url && (
                    <p className="vr-more">
                      <a href={item.url} target="_blank" rel="noopener noreferrer">
                        {item.type === "publication" ? "Read the paper" : "Open the link"}
                      </a>
                    </p>
                  )}
                </div>
              </article>
            ))}
          </section>

          <section id="stack" tabIndex={-1} aria-labelledby="vr-h-stack">
            <h2 id="vr-h-stack">Stack</h2>
            <dl className="vr-stack">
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

          <section id="repositories" tabIndex={-1} aria-labelledby="vr-h-repositories">
            <h2 id="vr-h-repositories">Repositories</h2>
            <p className="vr-source" data-kind={source.kind}>
              {describeSource(source, data.snapshot)}
            </p>
            <table className="vr-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">What it is</th>
                  <th scope="col">Language</th>
                  <th scope="col" className="vr-num">
                    Stars
                  </th>
                  <th scope="col" className="vr-num">
                    Last push
                  </th>
                </tr>
              </thead>
              <tbody>
                {repos.map((repo) => (
                  <tr key={repo.name}>
                    <th scope="row">
                      <a href={repo.html_url} target="_blank" rel="noopener noreferrer">
                        {repo.name}
                      </a>
                    </th>
                    <td className="vr-what">
                      {repo.description ? typeset(repo.description) : ""}
                      {repo.homepage && (
                        <>
                          {" "}
                          <a href={repo.homepage} target="_blank" rel="noopener noreferrer">
                            {hostAndPath(repo.homepage)}
                          </a>
                        </>
                      )}
                    </td>
                    <td className="vr-lang">{repo.language ?? ""}</td>
                    <td className="vr-num" data-empty={repo.stargazers_count === 0 || undefined}>
                      {repo.stargazers_count}
                      <span className="vr-unit"> {repo.stargazers_count === 1 ? "star" : "stars"}</span>
                    </td>
                    <td className="vr-num vr-pushed">{formatPushed(repo.pushed_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section id="contact" tabIndex={-1} aria-labelledby="vr-h-contact">
            <h2 id="vr-h-contact">Contact</h2>
            <p className="vr-email">
              <a href={`mailto:${identity.email}`}>{identity.email}</a>
            </p>
            <div className="vr-reach">
              <CopyCommand command={`ssh ssh.${identity.domain}`} />
              <ul className="v-links">
                <li>
                  <a href={resume}>Resume</a>
                </li>
                {links.items.map((link) => (
                  <li key={link.url}>
                    <a href={link.url} target="_blank" rel="noopener noreferrer">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </main>
      </div>

      <Palette data={data} repos={repos} sections={sections} />
    </div>
  );
}
