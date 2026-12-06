"use client";

import type { AchievementItem, EducationItem, ExperienceItem } from "@/lib/types";
import { dateRange, monthNumber, resumePath, slug, typeset, useRepoFeed, type PortfolioData, type Repo } from "../shared";
import {
  AchievementLink,
  Section,
  Shell,
  SourceNote,
  capitalize,
  isOpen,
  leadVerb,
  roleSteps,
  sentences,
  splitAchievements,
  teamOf,
  type RefSection,
} from "./kit";
import "./b.css";

type Entry =
  | { kind: "job"; at: number; job: ExperienceItem }
  | { kind: "school"; at: number; school: EducationItem }
  | { kind: "notable"; at: number; item: AchievementItem; year: string | null };

/** A date from the data as a calendar version: "Aug 2026" is 2026.08, a bare year stays a year. */
function calver(text: string): string {
  const months = monthNumber(text, "start");
  if (!Number.isFinite(months)) return text;
  const year = Math.floor(months / 12);
  return /[A-Za-z]{3}/.test(text) ? `${year}.${String((months % 12) + 1).padStart(2, "0")}` : String(year);
}

function Job({ job, awards }: { job: ExperienceItem; awards: AchievementItem[] }) {
  const steps = roleSteps(job);
  const versions =
    steps.length > 0
      ? steps
      : [{ title: job.role, start: job.start, end: job.end, current: isOpen(job.end), note: null, promoted: false }];
  // Each sentence of the description is one change, hung on its leading verb.
  const changes = sentences(job.description).map((text) => ({ text, ...leadVerb(text) }));

  return (
    <article className="rb-entry" id={`job-${slug(job.company)}`} tabIndex={-1}>
      <header className="rb-row">
        <p className="rb-gutter rb-when">
          <span>{dateRange(job.start, job.end)}</span>
          <span>{job.location}</span>
        </p>
        <div>
          <h3>{job.company}</h3>
          {steps.length > 0 && <p className="rb-meta">{teamOf(job)}</p>}
        </div>
      </header>

      <ol className="rb-versions" role="list" aria-label={`Roles at ${job.company}, newest first`}>
        {versions.map((v) => (
          <li className="rb-row" key={v.title} data-current={v.current || undefined}>
            <span className="rb-gutter rb-ver">{calver(v.start)}</span>
            <span>
              <b>{v.title}</b>
              {v.note && (
                <span className="rb-note" data-promoted={v.promoted || undefined}>
                  {v.note}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>

      {(changes.length > 0 || awards.length > 0) && (
        <ul className="rb-changes">
          {changes.map((c) => (
            <li className="rb-row" key={c.text}>
              <span className="rb-gutter rb-verb">{c.verb} </span>
              <span className="rb-text">{typeset(c.rest)}</span>
            </li>
          ))}
          {awards.map((award) => (
            <li className="rb-row" key={award.title}>
              <span className="rb-gutter rb-verb">Awarded </span>
              <span className="rb-text">
                {typeset(award.title)}, {award.venue}. <AchievementLink item={award} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function groupByLanguage(repos: Repo[]): [string, Repo[]][] {
  const groups = new Map<string, Repo[]>();
  for (const repo of repos) {
    const language = repo.language ?? "Other";
    groups.set(language, [...(groups.get(language) ?? []), repo]);
  }
  return [...groups.entries()];
}

/**
 * Variant B, Changelog. The career typeset as release notes on one axis: dates, versions and
 * verbs hang in a right-aligned gutter, and what happened runs beside them. A promotion is a
 * new version of the same job.
 */
export function RefChangelog({ data }: { data: PortfolioData }) {
  const { identity, about, experience, education, achievements, skills, links } = data;
  const { repos, source } = useRepoFeed(data.snapshot);
  const { byCompany, rest } = splitAchievements(achievements.items, experience.items);

  const entries: Entry[] = [
    ...experience.items.map((job) => ({ kind: "job" as const, at: monthNumber(job.start, "start"), job })),
    ...education.items.map((school) => ({ kind: "school" as const, at: monthNumber(school.start, "start"), school })),
    ...rest.map((item) => {
      const year = /\b(?:19|20)\d{2}\b/.exec(item.venue)?.[0] ?? null;
      return { kind: "notable" as const, at: year ? Number(year) * 12 : Number.NEGATIVE_INFINITY, item, year };
    }),
  ].sort((a, b) => b.at - a.at);

  const sections: RefSection[] = [
    { id: "about", label: "About", count: null },
    { id: "changelog", label: "Changelog", count: entries.length },
    { id: "stack", label: "Stack", count: skills.groups.reduce((n, g) => n + g.items.length, 0) },
    { id: "repositories", label: "Repositories", count: repos.length },
    { id: "contact", label: "Contact", count: null },
  ];

  return (
    <Shell data={data} variant="b" sections={sections} repos={repos}>
      <Section id="about" title="About">
        <div className="rb-prose">
          {about.paragraphs.map((p) => (
            <p key={p}>{typeset(p)}</p>
          ))}
        </div>
      </Section>

      <Section id="changelog" title="Changelog">
        {entries.map((entry) => {
          if (entry.kind === "job") {
            return <Job key={entry.job.company} job={entry.job} awards={byCompany.get(entry.job.company) ?? []} />;
          }
          if (entry.kind === "school") {
            const { school } = entry;
            return (
              <article className="rb-entry" key={school.institution}>
                <header className="rb-row">
                  <p className="rb-gutter rb-when">
                    <span>{dateRange(school.start, school.end)}</span>
                  </p>
                  <h3>{school.institution}</h3>
                </header>
                <ol className="rb-versions" role="list">
                  <li className="rb-row">
                    <span className="rb-gutter rb-ver">{calver(school.end)}</span>
                    <span>
                      <b>{school.degree}</b>
                      <span className="rb-note">CGPA {school.cgpa}</span>
                    </span>
                  </li>
                </ol>
              </article>
            );
          }
          const { item, year } = entry;
          return (
            <article className="rb-entry" key={item.title}>
              <header className="rb-row">
                <p className="rb-gutter rb-when">
                  {year && <span>{year}</span>}
                  <span>{capitalize(item.type)}</span>
                </p>
                <div>
                  <h3 className="rf-long">{typeset(item.title)}</h3>
                  <p className="rb-meta">{item.venue}</p>
                  {item.url && (
                    <p className="rf-more">
                      <AchievementLink item={item} />
                    </p>
                  )}
                </div>
              </header>
            </article>
          );
        })}
      </Section>

      <Section id="stack" title="Stack">
        <dl className="rb-list">
          {skills.groups.map((group) => (
            <div className="rb-row" key={group.label}>
              <dt className="rb-gutter">{group.label}</dt>
              <dd>{group.items.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="repositories" title="Repositories" aside={<SourceNote source={source} snapshot={data.snapshot} />}>
        <dl className="rb-list rb-langs">
          {groupByLanguage(repos).map(([language, list]) => (
            <div className="rb-row" key={language}>
              <dt className="rb-gutter">{language}</dt>
              <dd>
                <ul>
                  {list.map((repo) => {
                    const tip = `rb-tip-${slug(repo.name)}`;
                    return (
                      <li key={repo.name}>
                        <a
                          href={repo.html_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-describedby={repo.description ? tip : undefined}
                        >
                          {repo.name}
                        </a>
                        {repo.description && (
                          <p className="rf-tip" id={tip}>
                            <b aria-hidden="true">{repo.name}</b>
                            {typeset(repo.description)}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="contact" title="Contact">
        <dl className="rb-list rb-contact">
          <div className="rb-row">
            <dt className="rb-gutter">Email</dt>
            <dd className="rf-email">
              <a href={`mailto:${identity.email}`}>{identity.email}</a>
            </dd>
          </div>
          <div className="rb-row">
            <dt className="rb-gutter">Elsewhere</dt>
            <dd>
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
            </dd>
          </div>
        </dl>
      </Section>
    </Shell>
  );
}
