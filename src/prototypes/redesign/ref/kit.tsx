"use client";

import { createContext, useContext, type HTMLAttributes, type ReactNode } from "react";
import type { AchievementItem, ExperienceItem, LinkItem, Skills } from "@/lib/types";
import { fontVars } from "../fonts";
import { Palette, PaletteTrigger } from "../palette";
import {
  Hero,
  dateRange,
  resumePath,
  skillsIn,
  slug,
  typeset,
  useActiveSection,
  type CSSVars,
  type PortfolioData,
  type Repo,
} from "../shared";
import "../base.css";
import "./ref.css";

/*
 * Shared by Trace and the takes on it: the page shell with its sticky index, the sections every
 * variant sets the same way, and the readers that turn a job in data/experience.json into its
 * roles and team.
 */

function capitalize(text: string): string {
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
}

/** A job's roles, newest first. Empty when the data gives the job a single role. */
export function roleSteps(job: ExperienceItem): RoleStep[] {
  const roles = job.roles ?? [];
  if (roles.length < 2) return [];
  return roles.map((role) => ({ ...role, current: isOpen(role.end) }));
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

/** The links for reaching Dhev, without the ones that show what he watches and reads. */
export function reachLinks(items: LinkItem[]): LinkItem[] {
  return items.filter((link) => !link.personal);
}

export function personalLinks(items: LinkItem[]): LinkItem[] {
  return items.filter((link) => link.personal);
}

export interface RefSection {
  id: string;
  label: string;
  count: number | null;
  /** The half of the page the section belongs to, for the variant that splits it in two. */
  group?: string;
}

/** The sections of the unchanged Trace order, with their counts. */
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

/** Sections in page order, with neighbours that share a group gathered under its name. */
function railEntries(sections: RefSection[]): { group: string | null; sections: RefSection[] }[] {
  const entries: { group: string | null; sections: RefSection[] }[] = [];
  for (const section of sections) {
    const last = entries[entries.length - 1];
    if (section.group && last?.group === section.group) last.sections.push(section);
    else entries.push({ group: section.group ?? null, sections: [section] });
  }
  return entries;
}

function RailLink({ section, active }: { section: RefSection; active: boolean }) {
  return (
    <a href={`#${section.id}`} aria-current={active ? "location" : undefined}>
      <span>{section.label}</span>
      {section.count !== null && <span className="rf-rail-count">{section.count}</span>}
    </a>
  );
}

/** The page every variant shares: hero, the sticky index, the sections, and search. */
export function Shell({
  data,
  variant,
  sections,
  repos,
  footer,
  children,
}: {
  data: PortfolioData;
  variant: string;
  sections: RefSection[];
  repos: Repo[];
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
            {railEntries(sections).map((entry) =>
              entry.group ? (
                <li key={entry.group} className="rf-rail-group" data-group={slug(entry.group)}>
                  <span>{entry.group}</span>
                  <ol role="list">
                    {entry.sections.map((s) => (
                      <li key={s.id}>
                        <RailLink section={s} active={active === s.id} />
                      </li>
                    ))}
                  </ol>
                </li>
              ) : (
                <li key={entry.sections[0].id}>
                  <RailLink section={entry.sections[0]} active={active === entry.sections[0].id} />
                </li>
              ),
            )}
          </ol>
          <PaletteTrigger />
        </nav>

        <main className="rf-main">{children}</main>
        {footer}
      </div>

      <Palette data={data} repos={repos} sections={sections} />
    </div>
  );
}

/** The heading level of a section title. A record's title sits one level below it. */
const SectionLevel = createContext<2 | 3>(2);

function Heading({ level, ...rest }: { level: 2 | 3 | 4 } & HTMLAttributes<HTMLHeadingElement>) {
  const Tag = `h${level}` as const;
  return <Tag {...rest} />;
}

/**
 * One half of a page split in two: its name as a heading, with the sections inside it one
 * heading level down. It adds no wrapper, so those sections stay children of the main column.
 */
export function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <>
      <h2 className="rf-part" id={`rf-part-${id}`} data-part={id}>
        {title}
      </h2>
      <SectionLevel.Provider value={3}>{children}</SectionLevel.Provider>
    </>
  );
}

export function Section({
  id,
  title,
  aside,
  children,
}: {
  id: string;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const level = useContext(SectionLevel);
  return (
    <section id={id} tabIndex={-1} aria-labelledby={`rf-h-${id}`}>
      <div className="rf-head">
        <Heading level={level} id={`rf-h-${id}`}>
          {title}
        </Heading>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** The title of one record: a job, a school, a paper. */
export function Title({ long = false, children }: { long?: boolean; children: ReactNode }) {
  const level = useContext(SectionLevel);
  return (
    <Heading level={level === 2 ? 3 : 4} className={long ? "rf-title rf-long" : "rf-title"}>
      {children}
    </Heading>
  );
}

export function About({ data }: { data: PortfolioData }) {
  return (
    <Section id="about" title="About">
      <div className="rf-prose">
        {data.about.paragraphs.map((p) => (
          <p key={p}>{typeset(p)}</p>
        ))}
      </div>
    </Section>
  );
}

/** Every job as a record: when and where on the left, what it was on the right. */
export function Jobs({ data }: { data: PortfolioData }) {
  return data.experience.items.map((job) => {
    const steps = roleSteps(job);
    return (
      <article className="rf-record" key={job.company} id={`job-${slug(job.company)}`} tabIndex={-1}>
        <p className="rf-when">
          <span>{dateRange(job.start, job.end)}</span>
          <span>{job.location}</span>
        </p>
        <div>
          <Title>{job.company}</Title>
          <p className="rf-role">{steps.length > 0 ? teamOf(job) : job.role}</p>
          {steps.length > 0 && <RoleRows steps={steps} company={job.company} />}
          <p className="rf-desc">{typeset(job.description)}</p>
          <UsedLine used={usedIn(job, data.skills)} />
        </div>
      </article>
    );
  });
}

export function EducationRecords({ data }: { data: PortfolioData }) {
  return data.education.items.map((school) => (
    <article className="rf-record" key={school.institution}>
      <p className="rf-when">
        <span>{dateRange(school.start, school.end)}</span>
      </p>
      <div>
        <Title>{school.institution}</Title>
        <p className="rf-role">
          {school.degree}, CGPA {school.cgpa}
        </p>
      </div>
    </article>
  ));
}

export function Education({ data }: { data: PortfolioData }) {
  return (
    <Section id="education" title="Education">
      <EducationRecords data={data} />
    </Section>
  );
}

function AchievementLink({ item }: { item: AchievementItem }) {
  if (!item.url) return null;
  return (
    <a className="rf-link" href={item.url} target="_blank" rel="noopener noreferrer">
      {item.type === "publication" ? "Read the paper" : "Open the link"}
    </a>
  );
}

export function NotableRecords({ items }: { items: AchievementItem[] }) {
  return items.map((item) => (
    <article className="rf-record" key={item.title}>
      <p className="rf-when">
        <span>{capitalize(item.type)}</span>
      </p>
      <div>
        <Title long>{typeset(item.title)}</Title>
        <p className="rf-role">{item.venue}</p>
        {item.url && (
          <p className="rf-more">
            <AchievementLink item={item} />
          </p>
        )}
      </div>
    </article>
  ));
}

export function Notable({ items }: { items: AchievementItem[] }) {
  return (
    <Section id="notable" title="Notable">
      <NotableRecords items={items} />
    </Section>
  );
}

export function StackSection({ data }: { data: PortfolioData }) {
  return (
    <Section id="stack" title="Stack">
      <dl className="rf-stack">
        {data.skills.groups.map((group) => (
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
    </Section>
  );
}

/**
 * Contact: the address, then where else to reach Dhev, with the resume last.
 * The ssh command lives in the hero only. The accepted Trace lists every link, resume first.
 */
export function Contact({ data, everyLink = false }: { data: PortfolioData; everyLink?: boolean }) {
  const { identity, links } = data;
  const resume = (
    <li key="resume">
      <a href={resumePath(identity)}>Resume</a>
    </li>
  );
  return (
    <Section id="contact" title="Contact">
      <p className="rf-email">
        <a href={`mailto:${identity.email}`}>{identity.email}</a>
      </p>
      <ul className="v-links rf-reach">
        {everyLink && resume}
        {(everyLink ? links.items : reachLinks(links.items)).map((link) => (
          <li key={link.url}>
            <a href={link.url} target="_blank" rel="noopener noreferrer">
              {link.label}
            </a>
          </li>
        ))}
        {!everyLink && resume}
      </ul>
    </Section>
  );
}

/** One sentence on where a list came from, with a dot that is green when the answer is live. */
export function SourceNote({ live, children }: { live: boolean; children: ReactNode }) {
  return (
    <p className="rf-source" data-kind={live ? "live" : "saved"}>
      {children}
    </p>
  );
}

/** The roles held at one company, newest first. The one held now is marked by its colour. */
export function RoleRows({ steps, company }: { steps: RoleStep[]; company: string }) {
  return (
    <ol className="rf-roles" role="list" aria-label={`Roles at ${company}, newest first`}>
      {steps.map((step) => (
        <li key={step.title} data-current={step.current || undefined}>
          <span className="rf-roles-title">{step.title}</span>
          <span className="rf-roles-when">{dateRange(step.start, step.end)}</span>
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
export function RepoIndex({ repos }: { repos: Repo[] }) {
  const rows: CSSVars = {
    "--rows-3": Math.ceil(repos.length / 3),
    "--rows-2": Math.ceil(repos.length / 2),
  };
  return (
    <ul className="rf-index" style={rows}>
      {repos.map((repo) => {
        const tip = `rf-tip-${slug(repo.name)}`;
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
