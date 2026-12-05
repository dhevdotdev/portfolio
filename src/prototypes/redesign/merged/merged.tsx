"use client";

import { Fragment } from "react";
import { fontVars } from "../fonts";
import { Palette, PaletteTrigger } from "../palette";
import {
  Hero,
  buildHistory,
  describeSource,
  hostAndPath,
  resumePath,
  typeset,
  useRepoFeed,
  type PortfolioData,
} from "../shared";
import "../base.css";
import "./merged.css";

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Variant: Merged. Panes' window of edge-to-edge panes split by single lines, with Graph's
 * commit line carrying the history and Reference's aligned records and rows inside each pane.
 * Nothing follows the scroll: the index sits once above the name, and Cmd K reaches the rest.
 */
export function MergedVariant({ data }: { data: PortfolioData }) {
  const { identity, about, skills, links } = data;
  const { repos, source } = useRepoFeed(data.snapshot);
  const { commits, untagged } = buildHistory(data);

  // Achievements with no place on the line get a pane, named for the one thing when it holds one.
  const notable = untagged.length === 1 ? capitalize(untagged[0].type) : "Notable";
  const sections = [
    { id: "about", label: "About" },
    { id: "history", label: "History" },
    { id: "repositories", label: "Repositories" },
    { id: "stack", label: "Stack" },
    ...(untagged.length > 0 ? [{ id: "notable", label: notable }] : []),
    { id: "contact", label: "Contact" },
  ];

  return (
    <div className={`v vm ${fontVars}`}>
      <a className="proto-skip" href="#about">
        Skip to the content
      </a>
      <header className="vm-top">
        <div className="vm-bar">
          <nav className="vm-index" aria-label="Sections">
            <ul>
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`}>{s.label}</a>
                </li>
              ))}
            </ul>
          </nav>
          <PaletteTrigger />
        </div>
        <Hero data={data} prompt={false} />
      </header>

      <main className="vm-grid">
        <section id="about" className="vm-pane vm-about" tabIndex={-1} aria-labelledby="vm-h-about">
          <h2 id="vm-h-about">About</h2>
          <div className="vm-prose">
            {about.paragraphs.map((p) => (
              <p key={p}>{typeset(p)}</p>
            ))}
          </div>
        </section>

        <section id="history" className="vm-pane vm-history" tabIndex={-1} aria-labelledby="vm-h-history">
          <h2 id="vm-h-history">History</h2>
          <ol className="vm-graph vm-log" role="list">
            {commits.map((c) => (
              <Fragment key={c.id}>
                <li
                  id={c.id}
                  tabIndex={-1}
                  className="vm-row"
                  data-kind={c.kind}
                  data-lane={c.lane}
                  data-current={c.current || undefined}
                >
                  <span className="vm-rail" aria-hidden="true" />
                  <p className="vm-when">
                    <span className="vm-date">{c.when}</span>
                    {c.place && <span>{c.place}</span>}
                    {/* "Present" in the date already says this to a screen reader. */}
                    {c.current && (
                      <span className="vm-head" aria-hidden="true">
                        HEAD -&gt; main
                      </span>
                    )}
                    {c.lane === 1 && <span className="vm-branch">branch, merged</span>}
                  </p>
                  <div className="vm-what">
                    <h3>{c.title}</h3>
                    <p className="vm-role">{c.role}</p>
                    {c.body && <p className="vm-desc">{typeset(c.body)}</p>}
                    {c.used.length > 0 && <p className="vm-used">{c.used.join(", ")}</p>}
                  </div>
                </li>
                {c.tags.map((tag) => (
                  <li key={tag.title} className="vm-row" data-kind="tag" data-lane="0">
                    <span className="vm-rail" aria-hidden="true" />
                    <p className="vm-when">
                      <span className="vm-date">tag</span>
                      <span>{tag.type}</span>
                    </p>
                    <div className="vm-what">
                      <h3>
                        {tag.url ? (
                          <a href={tag.url} target="_blank" rel="noopener noreferrer">
                            {typeset(tag.title)}
                          </a>
                        ) : (
                          typeset(tag.title)
                        )}
                      </h3>
                      <p className="vm-role">{tag.venue}</p>
                    </div>
                  </li>
                ))}
              </Fragment>
            ))}
          </ol>
        </section>

        <section
          id="repositories"
          className="vm-pane vm-repos"
          tabIndex={-1}
          aria-labelledby="vm-h-repositories"
        >
          <h2 id="vm-h-repositories">Repositories</h2>
          <p className="vm-source">{describeSource(source, data.snapshot)}</p>
          <ol className="vm-graph vm-oneline" role="list">
            {repos.map((repo) => (
              <li key={repo.name} className="vm-row" data-lane="0">
                <span className="vm-rail" aria-hidden="true" />
                <div className="vm-repo-head">
                  <a className="vm-repo" href={repo.html_url} target="_blank" rel="noopener noreferrer">
                    {repo.name}
                  </a>
                  {repo.language && <span className="vm-lang">{repo.language}</span>}
                </div>
                <p className="vm-repo-what">
                  {repo.description ? typeset(repo.description) : ""}
                  {repo.homepage && (
                    <>
                      {" "}
                      <a href={repo.homepage} target="_blank" rel="noopener noreferrer">
                        {hostAndPath(repo.homepage)}
                      </a>
                    </>
                  )}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <div className="vm-side">
          <section id="stack" className="vm-pane vm-stack" tabIndex={-1} aria-labelledby="vm-h-stack">
            <h2 id="vm-h-stack">Stack</h2>
            <dl>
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

          {untagged.length > 0 && (
            <section id="notable" className="vm-pane vm-notable" tabIndex={-1} aria-labelledby="vm-h-notable">
              <h2 id="vm-h-notable">{notable}</h2>
              {untagged.map((item) => (
                <article key={item.title} className="vm-item">
                  {untagged.length > 1 && <p className="vm-kind">{item.type}</p>}
                  <h3>
                    {item.url ? (
                      <a href={item.url} target="_blank" rel="noopener noreferrer">
                        {typeset(item.title)}
                      </a>
                    ) : (
                      typeset(item.title)
                    )}
                  </h3>
                  <p className="vm-venue">{item.venue}</p>
                </article>
              ))}
            </section>
          )}

          <section id="contact" className="vm-pane vm-contact" tabIndex={-1} aria-labelledby="vm-h-contact">
            <h2 id="vm-h-contact">Contact</h2>
            <p className="vm-email">
              <a href={`mailto:${identity.email}`}>{identity.email}</a>
            </p>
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
        </div>
      </main>

      <Palette data={data} repos={repos} sections={sections} />
    </div>
  );
}
