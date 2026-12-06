"use client";

import type { ReactNode } from "react";
import type { AchievementItem, ExperienceItem, Skills } from "@/lib/types";
import { fontVars } from "../fonts";
import { Palette, PaletteTrigger } from "../palette";
import {
  Hero,
  dateRange,
  describeSource,
  resumePath,
  skillsIn,
  slug,
  typeset,
  useActiveSection,
  type CSSVars,
  type PortfolioData,
  type Repo,
  type RepoSnapshot,
  type RepoSource,
} from "../shared";
import "../base.css";
import "./ref.css";

/*
 * Shared by the five refined Reference variants (ref-a to ref-e): the page shell with its sticky
 * index, the sections every variant sets the same way, and the readers that turn a job in
 * data/experience.json into its roles, team and sentences. Each variant brings its own Work and
 * repositories.
 */

const PARTICLES = new Set(["up", "out", "off", "over", "down"]);

/** A description as its sentences. */
export function sentences(text: string): string[] {
  const parts = text.split(/\.\s+(?=[A-Z])/);
  return parts.map((part, i) => (i < parts.length - 1 ? `${part}.` : part));
}

/** A sentence as its leading verb and what follows: "Set up" and "the pipeline". */
export function leadVerb(sentence: string): { verb: string; rest: string } {
  const words = sentence.split(" ");
  const second = words[1]?.toLowerCase() ?? "";
  const take = words.length > 2 && (words[0] === "Also" || PARTICLES.has(second)) ? 2 : 1;
  return { verb: words.slice(0, take).join(" "), rest: words.slice(take).join(" ") };
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** True while a range from the data is still open: its end is "Present", not a date. */
export function isOpen(end: string): boolean {
  return !/\d{4}/.test(end);
}

export interface RoleStep {
  title: string;
  start: string;
  end: string;
  current: boolean;
  /** How the role began: a promotion from the one before it, or joining the company. */
  note: string | null;
  promoted: boolean;
}

/** A job's roles, newest first. Empty when the data gives the job a single role. */
export function roleSteps(job: ExperienceItem): RoleStep[] {
  const roles = job.roles ?? [];
  if (roles.length < 2) return [];
  return roles.map((role, i) => {
    const promoted = i < roles.length - 1;
    return {
      ...role,
      current: isOpen(role.end),
      promoted,
      note: promoted ? `Promoted from ${roles[i + 1].title}` : "Joined",
    };
  });
}

/** The job's role line without the current title in front of it: the team. */
export function teamOf(job: ExperienceItem): string {
  const lead = job.roles?.[0]?.title;
  return lead && job.role.startsWith(`${lead}, `) ? job.role.slice(lead.length + 2) : job.role;
}

/** The skills a job's role and description name, in the order the data lists them. */
export function usedIn(job: ExperienceItem, skills: Skills): string[] {
  return skillsIn(`${job.role} ${job.description}`, skills);
}

/** The skills a repository's description, language and topics name. */
export function usedInRepo(repo: Repo, skills: Skills): string[] {
  const topics = repo.topics.map((t) => t.replace(/-/g, " "));
  return skillsIn([repo.description, repo.language, ...topics].filter(Boolean).join(" . "), skills);
}

/** Achievements whose venue names the company, and the rest. */
export function splitAchievements(
  items: AchievementItem[],
  jobs: ExperienceItem[],
): { byCompany: Map<string, AchievementItem[]>; rest: AchievementItem[] } {
  const byCompany = new Map<string, AchievementItem[]>();
  const rest: AchievementItem[] = [];
  for (const item of items) {
    const job = jobs.find((j) => item.venue.toLowerCase().includes(j.company.toLowerCase()));
    if (job) byCompany.set(job.company, [...(byCompany.get(job.company) ?? []), item]);
    else rest.push(item);
  }
  return { byCompany, rest };
}

export interface RefSection {
  id: string;
  label: string;
  count: number | null;
  /** A section number, for the variant that numbers them. */
  mark?: string;
  sub?: { id: string; label: string; mark: string }[];
}

/** The sections of the unchanged Reference order, with their counts. */
export function baseSections(data: PortfolioData, repoCount: number): RefSection[] {
  const { experience, education, achievements, skills } = data;
  return [
    { id: "about", label: "About", count: null },
    { id: "work", label: "Work", count: experience.items.length },
    { id: "education", label: "Education", count: education.items.length },
    { id: "notable", label: "Notable", count: achievements.items.length },
    { id: "stack", label: "Stack", count: skills.groups.reduce((n, g) => n + g.items.length, 0) },
    { id: "repositories", label: "Repositories", count: repoCount },
    { id: "contact", label: "Contact", count: null },
  ];
}

/** The page every variant shares: hero, the sticky index, the sections, and search. */
export function Shell({
  data,
  variant,
  sections,
  repos,
  railExtra,
  footer,
  children,
}: {
  data: PortfolioData;
  variant: string;
  sections: RefSection[];
  repos: Repo[];
  railExtra?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const active = useActiveSection(sections.map((s) => s.id));
  return (
    <div className={`v rf rf-${variant} ${fontVars}`}>
      <a className="proto-skip" href={`#${sections[0]?.id ?? "top"}`}>
        Skip to the content
      </a>
      <header className="v-wrap">
        <Hero data={data} prompt={false} />
      </header>

      <div className="rf-layout v-wrap">
        <nav className="rf-rail" aria-label="Sections">
          <ol role="list">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} aria-current={active === s.id ? "location" : undefined}>
                  <span>
                    {s.mark && <span className="rf-mark">{s.mark}</span>}
                    {s.label}
                  </span>
                  {s.count !== null && <span className="rf-rail-count">{s.count}</span>}
                </a>
                {s.sub && (
                  <ol role="list">
                    {s.sub.map((sub) => (
                      <li key={sub.id}>
                        <a href={`#${sub.id}`}>
                          <span>
                            <span className="rf-mark">{sub.mark}</span>
                            {sub.label}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ol>
                )}
              </li>
            ))}
          </ol>
          <PaletteTrigger />
          {railExtra}
        </nav>

        <main className="rf-main">{children}</main>
        {footer}
      </div>

      <Palette data={data} repos={repos} sections={sections} />
    </div>
  );
}

export function Section({
  id,
  title,
  mark,
  aside,
  children,
}: {
  id: string;
  title: string;
  mark?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} tabIndex={-1} aria-labelledby={`rf-h-${id}`}>
      <div className="rf-head">
        <h2 id={`rf-h-${id}`}>
          {mark && <span className="rf-mark">{mark}</span>}
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function About({ data, mark }: { data: PortfolioData; mark?: string }) {
  return (
    <Section id="about" title="About" mark={mark}>
      <div className="rf-prose">
        {data.about.paragraphs.map((p) => (
          <p key={p}>{typeset(p)}</p>
        ))}
      </div>
    </Section>
  );
}

export function Education({ data }: { data: PortfolioData }) {
  return (
    <Section id="education" title="Education">
      {data.education.items.map((school) => (
        <article className="rf-record" key={school.institution}>
          <p className="rf-when">
            <span>{dateRange(school.start, school.end)}</span>
          </p>
          <div>
            <h3>{school.institution}</h3>
            <p className="rf-role">
              {school.degree}, CGPA {school.cgpa}
            </p>
          </div>
        </article>
      ))}
    </Section>
  );
}

export function AchievementLink({ item }: { item: AchievementItem }) {
  if (!item.url) return null;
  return (
    <a className="rf-link" href={item.url} target="_blank" rel="noopener noreferrer">
      {item.type === "publication" ? "Read the paper" : "Open the link"}
    </a>
  );
}

export function Notable({ items }: { items: AchievementItem[] }) {
  return (
    <Section id="notable" title="Notable">
      {items.map((item) => (
        <article className="rf-record" key={item.title}>
          <p className="rf-when">
            <span>{capitalize(item.type)}</span>
          </p>
          <div>
            <h3 className="rf-long">{typeset(item.title)}</h3>
            <p className="rf-role">{item.venue}</p>
            {item.url && (
              <p className="rf-more">
                <AchievementLink item={item} />
              </p>
            )}
          </div>
        </article>
      ))}
    </Section>
  );
}

export function StackSection({
  data,
  renderItem = (item) => item,
}: {
  data: PortfolioData;
  renderItem?: (item: string) => ReactNode;
}) {
  return (
    <Section id="stack" title="Stack">
      <dl className="rf-stack">
        {data.skills.groups.map((group) => (
          <div key={group.label}>
            <dt>{group.label}</dt>
            <dd>
              <ul>
                {group.items.map((item) => (
                  <li key={item}>{renderItem(item)}</li>
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

/** Contact: the address and the links. The ssh command lives in the hero only. */
export function Contact({ data }: { data: PortfolioData }) {
  const { identity, links } = data;
  return (
    <Section id="contact" title="Contact">
      <p className="rf-email">
        <a href={`mailto:${identity.email}`}>{identity.email}</a>
      </p>
      <ul className="v-links rf-reach">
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
    </Section>
  );
}

/** One sentence on where the repository list came from, with a dot that is green when live. */
export function SourceNote({ source, snapshot }: { source: RepoSource; snapshot: RepoSnapshot }) {
  return (
    <p className="rf-source" data-kind={source.kind}>
      {describeSource(source, snapshot)}
    </p>
  );
}

/** The roles held at one company, newest first, with how each began. */
export function RoleRows({ steps, company }: { steps: RoleStep[]; company: string }) {
  return (
    <ol className="rf-roles" role="list" aria-label={`Roles at ${company}, newest first`}>
      {steps.map((step) => (
        <li key={step.title} data-current={step.current || undefined}>
          <span className="rf-roles-title">{step.title}</span>
          <span className="rf-roles-when">{dateRange(step.start, step.end)}</span>
          {step.note && (
            <span className="rf-roles-note" data-promoted={step.promoted || undefined}>
              {step.note}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

export function UsedLine({ used }: { used: string[] }) {
  if (used.length === 0) return null;
  return (
    <p className="rf-used">
      <a className="rf-link" href="#stack">
        Stack
      </a>
      <span>{used.join(", ")}</span>
    </p>
  );
}

/**
 * Every repository on one line each, in columns read downwards: name, then language.
 * What a repository is shows on the line under the index for the one pointed at or focused,
 * and under each name where there is no pointer to hover with.
 */
export function RepoIndex({ repos, uses }: { repos: Repo[]; uses?: (repo: Repo) => string }) {
  const rows: CSSVars = {
    "--rows-3": Math.ceil(repos.length / 3),
    "--rows-2": Math.ceil(repos.length / 2),
  };
  return (
    <ul className="rf-index" style={rows}>
      {repos.map((repo) => {
        const tip = `rf-tip-${slug(repo.name)}`;
        return (
          <li key={repo.name} data-uses={uses?.(repo) || undefined}>
            <a
              href={repo.html_url}
              target="_blank"
              rel="noopener noreferrer"
              aria-describedby={repo.description ? tip : undefined}
            >
              {repo.name}
            </a>
            <span className="rf-leader" aria-hidden="true" />
            <span className="rf-lang">{repo.language ?? ""}</span>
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
  );
}
