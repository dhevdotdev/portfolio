"use client";

import { fontVars } from "../fonts";
import { Palette, PaletteTrigger } from "../palette";
import {
  CopyCommand,
  Hero,
  buildHistory,
  describeSource,
  formatPushed,
  hostAndPath,
  resumePath,
  typeset,
  useRepoFeed,
  type PortfolioData,
} from "../shared";
import "../base.css";
import "./graph.css";

const SECTIONS = [
  { id: "about", label: "About" },
  { id: "history", label: "History" },
  { id: "stack", label: "Stack" },
  { id: "repositories", label: "Repositories" },
  { id: "contact", label: "Contact" },
] as const;

/**
 * Variant: Graph. One line runs down the page the way `git log --graph` draws it:
 * the career is the main line, the internship a branch, and repositories a one-line log.
 */
export function GraphVariant({ data }: { data: PortfolioData }) {
  const { identity, about, skills, links } = data;
  const { repos, source } = useRepoFeed(data.snapshot);
  const { commits, untagged } = buildHistory(data);
  const [lede, ...rest] = about.paragraphs;

  return (
    <div className={`v vg ${fontVars}`}>
      <a className="proto-skip" href="#about">
        Skip to the content
      </a>
      <div className="vg-search v-wrap">
        <PaletteTrigger />
      </div>
      <main className="v-wrap">
        <Hero data={data} prompt={false} />

        <section id="about" className="vg-about" tabIndex={-1} aria-label="About">
          {lede && <p className="vg-lede">{typeset(lede)}</p>}
          <div className="vg-prose">
            {rest.map((p) => (
              <p key={p}>{typeset(p)}</p>
            ))}
          </div>
        </section>

        <section id="history" tabIndex={-1} aria-labelledby="vg-h-history">
          <h2 id="vg-h-history" className="vg-heading">
            History
          </h2>
          <ol className="vg-graph">
            {commits.map((c) => (
              <li
                key={c.id}
                id={c.id}
                tabIndex={-1}
                className="vg-commit"
                data-lane={c.lane}
                data-current={c.current || undefined}
              >
                <span className="vg-rail" aria-hidden="true" />
                <div className="vg-body">
                  <p className="vg-ref">
                    <span className="vg-when">{c.when}</span>
                    {c.place && <span>{c.place}</span>}
                    {c.current && <span className="vg-head">HEAD -&gt; main</span>}
                    {c.lane === 1 && <span className="vg-branch">branch, merged</span>}
                    {c.tags.map((t) => (
                      <span className="vg-tag" key={t.title}>
                        tag: {typeset(t.title)}
                      </span>
                    ))}
                  </p>
                  <h3>{c.title}</h3>
                  <p className="vg-role">{c.role}</p>
                  {c.body && <p className="vg-desc">{typeset(c.body)}</p>}
                  {c.used.length > 0 && (
                    <p className="vg-used">
                      <a href="#stack">Stack</a>
                      <span>{c.used.join(", ")}</span>
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>

          {untagged.length > 0 && (
            <ul className="vg-notable">
              {untagged.map((item) => (
                <li key={item.title}>
                  <p className="vg-ref">
                    <span className="vg-when">{item.type}</span>
                  </p>
                  <p className="vg-notable-title">
                    {item.url ? (
                      <a href={item.url} target="_blank" rel="noopener noreferrer">
                        {typeset(item.title)}
                      </a>
                    ) : (
                      typeset(item.title)
                    )}
                  </p>
                  <p className="vg-role">{item.venue}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section id="stack" tabIndex={-1} aria-labelledby="vg-h-stack">
          <h2 id="vg-h-stack" className="vg-heading">
            Stack
          </h2>
          <ul className="vg-stack">
            {skills.groups.map((group) => (
              <li key={group.label}>
                <span className="vg-stack-label">{group.label}</span>
                {group.items.map((item) => (
                  <span className="vg-skill" key={item}>
                    {item}
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </section>

        <section id="repositories" tabIndex={-1} aria-labelledby="vg-h-repositories">
          <h2 id="vg-h-repositories" className="vg-heading">
            Repositories
          </h2>
          <p className="vg-source">{describeSource(source, data.snapshot)}</p>
          <ol className="vg-graph vg-oneline">
            {repos.map((repo) => (
              <li key={repo.name} className="vg-commit" data-lane="0">
                <span className="vg-rail" aria-hidden="true" />
                <div className="vg-line">
                  <span className="vg-when">{formatPushed(repo.pushed_at)}</span>
                  <a className="vg-repo" href={repo.html_url} target="_blank" rel="noopener noreferrer">
                    {repo.name}
                  </a>
                  <span className="vg-what">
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
                  <span className="vg-lang">{repo.language ?? ""}</span>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="contact" className="vg-contact" tabIndex={-1} aria-labelledby="vg-h-contact">
          <h2 id="vg-h-contact" className="vg-heading">
            Contact
          </h2>
          <p className="vg-email">
            <a href={`mailto:${identity.email}`}>{identity.email}</a>
          </p>
          <div className="vg-reach">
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
          </div>
        </section>
      </main>

      <Palette data={data} repos={repos} sections={SECTIONS} />
    </div>
  );
}
