"use client";

import type { ReactNode } from "react";
import { dateRange, hostAndPath, resumePath, slug, typeset, useRepoFeed, type PortfolioData } from "../shared";
import {
  About,
  AchievementLink,
  Section,
  Shell,
  SourceNote,
  capitalize,
  roleSteps,
  teamOf,
  usedIn,
  type RefSection,
  type RoleStep,
} from "./kit";
import "./d.css";

type Row = [term: string, value: ReactNode];

/** Terms and their values, ruled like the rows of a datasheet. */
function Spec({ rows }: { rows: Row[] }) {
  return (
    <dl className="rd-spec">
      {rows.map(([term, value], i) => (
        <div key={`${i}-${term}`}>
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/*
 * The tables keep explicit roles: on narrow screens their rows are laid out as blocks, and
 * some browsers drop table semantics once display changes.
 */
function RolesTable({ n, company, steps }: { n: number; company: string; steps: RoleStep[] }) {
  return (
    <table className="rd-table rd-roles" role="table">
      <caption>
        <b>Table {n}.</b>Roles at {company}, newest first
      </caption>
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">
            Title
          </th>
          <th scope="col" role="columnheader">
            Period
          </th>
          <th scope="col" role="columnheader">
            Change
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {steps.map((step) => (
          <tr role="row" key={step.title} data-current={step.current || undefined}>
            <th scope="row" role="rowheader">
              {step.title}
            </th>
            <td role="cell" className="rd-period">
              {dateRange(step.start, step.end)}
            </td>
            <td role="cell" className="rd-change" data-promoted={step.promoted || undefined}>
              {step.note}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Variant D, Spec. The page set as a numbered reference: every section and employer has a
 * number, every fact sits in a ruled row under its term, and the two things that are tables,
 * the roles held at one company and the repositories, are captioned ones.
 */
export function RefSpec({ data }: { data: PortfolioData }) {
  const { identity, experience, education, achievements, skills, links } = data;
  const { repos, source } = useRepoFeed(data.snapshot);

  const sections: RefSection[] = [
    { id: "about", label: "About", count: null },
    { id: "work", label: "Work", count: null },
    { id: "education", label: "Education", count: null },
    { id: "notable", label: "Notable", count: null },
    { id: "stack", label: "Stack", count: null },
    { id: "repositories", label: "Repositories", count: null },
    { id: "contact", label: "Contact", count: null },
  ].map((s, i) => ({ ...s, mark: String(i + 1) }));
  const mark = (id: string) => sections.find((s) => s.id === id)?.mark ?? "";
  const work = sections.find((s) => s.id === "work");
  if (work) {
    work.sub = experience.items.map((job, i) => ({
      id: `job-${slug(job.company)}`,
      label: job.company,
      mark: `${work.mark}.${i + 1}`,
    }));
  }

  // Tables are numbered in the order they appear: one per job with several roles, then repositories.
  const promoted = experience.items.filter((job) => roleSteps(job).length > 0);
  const tableOf = (company: string) => promoted.findIndex((job) => job.company === company) + 1;

  return (
    <Shell data={data} variant="d" sections={sections} repos={repos}>
      <About data={data} mark={mark("about")} />

      <Section id="work" title="Work" mark={mark("work")}>
        {experience.items.map((job, i) => {
          const steps = roleSteps(job);
          const used = usedIn(job, skills);
          const rows: Row[] = [
            ["Period", dateRange(job.start, job.end)],
            ["Location", job.location],
            steps.length > 0 ? ["Team", teamOf(job)] : ["Role", job.role],
            ["Scope", typeset(job.description)],
          ];
          if (steps.length > 0) {
            rows.splice(2, 0, [
              "Role",
              <>
                {steps[0]?.title}{" "}
                <a className="rf-link rd-ref" href={`#roles-${slug(job.company)}`}>
                  Table {tableOf(job.company)}
                </a>
              </>,
            ]);
          }
          if (used.length > 0) {
            rows.push([
              "Uses",
              <>
                {used.join(", ")}{" "}
                <a className="rf-link rd-ref" href="#stack">
                  §{mark("stack")}
                </a>
              </>,
            ]);
          }
          return (
            <article className="rd-sub" key={job.company} id={`job-${slug(job.company)}`} tabIndex={-1}>
              <h3>
                <span className="rf-mark">
                  {mark("work")}.{i + 1}
                </span>
                {job.company}
              </h3>
              <Spec rows={rows} />
              {steps.length > 0 && (
                <div id={`roles-${slug(job.company)}`} tabIndex={-1}>
                  <RolesTable n={tableOf(job.company)} company={job.company} steps={steps} />
                </div>
              )}
            </article>
          );
        })}
      </Section>

      <Section id="education" title="Education" mark={mark("education")}>
        {education.items.map((school) => (
          <Spec
            key={school.institution}
            rows={[
              ["Institution", <strong key="s">{school.institution}</strong>],
              ["Degree", school.degree],
              ["Period", dateRange(school.start, school.end)],
              ["CGPA", school.cgpa],
            ]}
          />
        ))}
      </Section>

      <Section id="notable" title="Notable" mark={mark("notable")}>
        <Spec
          rows={achievements.items.map((item) => [
            capitalize(item.type),
            <>
              <strong>{typeset(item.title)}</strong>
              <span className="rd-sub-line">
                {item.venue} <AchievementLink item={item} />
              </span>
            </>,
          ])}
        />
      </Section>

      <Section id="stack" title="Stack" mark={mark("stack")}>
        <Spec rows={skills.groups.map((group) => [group.label, <span key="g" className="rd-items">{group.items.join(", ")}</span>])} />
      </Section>

      <Section
        id="repositories"
        title="Repositories"
        mark={mark("repositories")}
        aside={<SourceNote source={source} snapshot={data.snapshot} />}
      >
        <table className="rd-table rd-repos" role="table">
          <caption>
            <b>Table {promoted.length + 1}.</b>Public repositories, most recently pushed first
          </caption>
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">
                Name
              </th>
              <th scope="col" role="columnheader">
                Language
              </th>
              <th scope="col" role="columnheader">
                Description
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {repos.map((repo) => (
              <tr role="row" key={repo.name}>
                <th scope="row" role="rowheader">
                  <a href={repo.html_url} target="_blank" rel="noopener noreferrer">
                    {repo.name}
                  </a>
                </th>
                <td role="cell" className="rd-lang">
                  {repo.language ?? ""}
                </td>
                <td role="cell" className="rd-what">
                  {repo.description ? typeset(repo.description) : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section id="contact" title="Contact" mark={mark("contact")}>
        <Spec
          rows={[
            [
              "Email",
              <a key="e" className="rf-link" href={`mailto:${identity.email}`}>
                {identity.email}
              </a>,
            ],
            [
              "Resume",
              <a key="r" className="rf-link" href={resumePath(identity)}>
                {identity.domain}
                {resumePath(identity)}
              </a>,
            ],
            ...links.items.map(
              (link): Row => [
                link.label,
                <a key={link.url} className="rf-link" href={link.url} target="_blank" rel="noopener noreferrer">
                  {hostAndPath(link.url)}
                </a>,
              ],
            ),
          ]}
        />
      </Section>
    </Shell>
  );
}
