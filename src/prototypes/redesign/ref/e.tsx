"use client";

import { useMemo, useState } from "react";
import { dateRange, skillsIn, slug, typeset, useRepoFeed, type PortfolioData } from "../shared";
import {
  About,
  Contact,
  Education,
  Notable,
  RepoIndex,
  RoleRows,
  Section,
  Shell,
  SourceNote,
  StackSection,
  baseSections,
  roleSteps,
  sentences,
  teamOf,
  usedIn,
  usedInRepo,
} from "./kit";
import "./e.css";

/**
 * The rules that tie a technology to the lines that name it. They are plain CSS, written out once
 * per technology, so pointing at or focusing a name works before any script has run:
 * :has() finds the name being pointed at, and the lines carrying its token light up.
 */
function crossReferenceCss(tokens: string[]): string {
  return tokens
    .map((t) => {
      const on = `.rf.rf-e:has([data-skill="${t}"]:is(:hover,:focus-visible,[aria-pressed="true"]))`;
      const line = `${on} [data-uses~="${t}"]`;
      return (
        `${line},${line} *{color:var(--text)}` +
        `${line}{background-color:var(--wash);box-shadow:0 0 0 var(--spread) var(--wash)}` +
        `.rf.rf-e:has([data-uses~="${t}"]:hover) [data-skill="${t}"]{color:var(--peach);text-decoration-color:var(--peach)}`
      );
    })
    .join("");
}

/**
 * Variant E, Cross-reference. The index also lists the technologies. Point at one, focus it or
 * pin it, and every sentence and repository that names it lights up while the rest steps back;
 * point at a line and its technologies light in the index.
 */
export function RefCrossReference({ data }: { data: PortfolioData }) {
  const { experience, achievements, skills } = data;
  const { repos, source } = useRepoFeed(data.snapshot);
  const [pinned, setPinned] = useState<string | null>(null);

  // How many sentences about work and how many repositories name each technology.
  const places = useMemo(() => {
    const found = new Map<string, { work: number; repos: number }>();
    const add = (names: string[], kind: "work" | "repos") => {
      for (const name of names) {
        const at = found.get(name) ?? { work: 0, repos: 0 };
        at[kind] += 1;
        found.set(name, at);
      }
    };
    for (const job of experience.items) {
      for (const line of sentences(job.description)) add(skillsIn(line, skills), "work");
    }
    for (const repo of repos) add(usedInRepo(repo, skills), "repos");
    return found;
  }, [experience, repos, skills]);

  const linked = useMemo(
    () => skills.groups.flatMap((g) => g.items).filter((name) => places.has(name)),
    [skills, places],
  );
  const css = useMemo(() => crossReferenceCss(linked.map(slug)), [linked]);
  const tokens = (text: string) => skillsIn(text, skills).map(slug).join(" ") || undefined;

  /** A technology as a control where the page has lines to show for it, and plain text where it has none. */
  const skill = (name: string) =>
    places.has(name) ? (
      <button
        type="button"
        className="re-skill"
        data-skill={slug(name)}
        aria-pressed={pinned === name}
        onClick={() => setPinned((now) => (now === name ? null : name))}
      >
        {name}
      </button>
    ) : (
      name
    );

  const at = pinned ? places.get(pinned) : undefined;
  const count = at
    ? `${at.work} ${at.work === 1 ? "line" : "lines"} of work, ${at.repos} ${at.repos === 1 ? "repository" : "repositories"}`
    : "";

  const filter = (
    <div className="re-filter">
      <p className="re-filter-label" id="re-filter-label">
        {pinned ? (
          <>
            Showing <b>{pinned}</b>
          </>
        ) : (
          "Show where I used"
        )}
      </p>
      <ul aria-labelledby="re-filter-label">
        {linked.map((name) => (
          <li key={name}>{skill(name)}</li>
        ))}
      </ul>
      <p className="re-filter-count">
        {pinned && (
          <>
            {count}{" "}
            <button type="button" className="re-clear" onClick={() => setPinned(null)}>
              Clear
            </button>
          </>
        )}
      </p>
    </div>
  );

  return (
    <Shell data={data} variant="e" sections={baseSections(data, repos.length)} repos={repos} railExtra={filter}>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <p className="v-visually-hidden" role="status">
        {pinned ? `${pinned} pinned: ${count}.` : ""}
      </p>

      <About data={data} />

      <Section id="work" title="Work">
        {experience.items.map((job) => {
          const steps = roleSteps(job);
          const used = usedIn(job, skills);
          return (
            <article className="rf-record" key={job.company} id={`job-${slug(job.company)}`} tabIndex={-1}>
              <p className="rf-when">
                <span>{dateRange(job.start, job.end)}</span>
                <span>{job.location}</span>
              </p>
              <div>
                <h3>{job.company}</h3>
                <p className="rf-role">{steps.length > 0 ? teamOf(job) : job.role}</p>
                {steps.length > 0 && <RoleRows steps={steps} company={job.company} />}
                <p className="rf-desc">
                  {sentences(job.description).map((sentence) => (
                    <span key={sentence} data-uses={tokens(sentence)}>
                      {typeset(sentence)}{" "}
                    </span>
                  ))}
                </p>
                {used.length > 0 && (
                  <p className="rf-used re-used">
                    <span>Stack</span>
                    {used.map((name) => (
                      <span key={name}>{skill(name)}</span>
                    ))}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </Section>

      <Education data={data} />
      <Notable items={achievements.items} />
      <StackSection data={data} renderItem={skill} />

      <Section id="repositories" title="Repositories" aside={<SourceNote source={source} snapshot={data.snapshot} />}>
        <RepoIndex repos={repos} uses={(repo) => usedInRepo(repo, skills).map(slug).join(" ")} />
      </Section>

      <Contact data={data} />
    </Shell>
  );
}
