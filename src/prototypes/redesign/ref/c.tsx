"use client";

import { Fragment } from "react";
import { buildHistory, slug, typeset, useRepoFeed, type PortfolioData } from "../shared";
import {
  About,
  Contact,
  Notable,
  Section,
  Shell,
  SourceNote,
  StackSection,
  UsedLine,
  capitalize,
  roleSteps,
  teamOf,
  usedIn,
  type RefSection,
} from "./kit";
import "./c.css";

/** The line beside one row. The fill follows the reader down the history where the browser can. */
function Rail() {
  return (
    <span className="rc-rail" aria-hidden="true">
      <span className="rc-fill" />
    </span>
  );
}

/**
 * Variant C, Line. Jobs and the degree share one history, drawn as a single thin line with a
 * commit for each start. A promotion is a commit of its own, and a range that sits wholly inside
 * another, the internship during the degree, leaves the line and rejoins it.
 */
export function RefLine({ data }: { data: PortfolioData }) {
  const { experience, skills } = data;
  const { repos, source } = useRepoFeed(data.snapshot);
  const { commits, untagged } = buildHistory(data);

  const sections: RefSection[] = [
    { id: "about", label: "About", count: null },
    { id: "history", label: "History", count: commits.length },
    ...(untagged.length > 0 ? [{ id: "notable", label: "Notable", count: untagged.length }] : []),
    { id: "stack", label: "Stack", count: skills.groups.reduce((n, g) => n + g.items.length, 0) },
    { id: "repositories", label: "Repositories", count: repos.length },
    { id: "contact", label: "Contact", count: null },
  ];

  return (
    <Shell data={data} variant="c" sections={sections} repos={repos}>
      <About data={data} />

      <Section id="history" title="History">
        <ol className="rc-log" role="list">
          {commits.map((c) => {
            const job = c.kind === "job" ? experience.items.find((j) => `job-${slug(j.company)}` === c.id) : undefined;
            const steps = job ? roleSteps(job) : [];
            const joined = steps[steps.length - 1];
            return (
              <Fragment key={c.id}>
                {steps.map((step, i) =>
                  step.promoted ? (
                    <li className="rc-row" data-kind="promotion" data-current={step.current || undefined} key={step.title}>
                      <Rail />
                      <p className="rc-when">
                        <span>{step.start}</span>
                      </p>
                      <p className="rc-what rc-event">
                        Promoted to {step.title}
                        <span>
                          from {steps[i + 1]?.title}, at {c.title}
                        </span>
                      </p>
                    </li>
                  ) : null,
                )}
                <li
                  id={c.id}
                  tabIndex={-1}
                  className="rc-row"
                  data-kind={c.kind}
                  data-lane={c.lane}
                  data-current={(c.current && steps.length === 0) || undefined}
                >
                  <Rail />
                  <p className="rc-when">
                    <span>{c.when}</span>
                    {c.place && <span>{c.place}</span>}
                  </p>
                  <div className="rc-what">
                    <h3>{c.title}</h3>
                    <p className="rf-role">{job && joined ? `${teamOf(job)}. Joined as ${joined.title}.` : c.role}</p>
                    {c.body && <p className="rf-desc">{typeset(c.body)}</p>}
                    {c.tags.map((tag) => (
                      <p className="rc-tag" key={tag.title}>
                        <span>{capitalize(tag.type)}</span>
                        {typeset(tag.title)}, {tag.venue}
                      </p>
                    ))}
                    {job && <UsedLine used={usedIn(job, skills)} />}
                  </div>
                </li>
              </Fragment>
            );
          })}
        </ol>
      </Section>

      {untagged.length > 0 && <Notable items={untagged} />}
      <StackSection data={data} />

      <Section id="repositories" title="Repositories" aside={<SourceNote source={source} snapshot={data.snapshot} />}>
        <ul className="rc-repos">
          {repos.map((repo) => (
            <li key={repo.name}>
              <a href={repo.html_url} target="_blank" rel="noopener noreferrer">
                {repo.name}
              </a>
              <span className="rc-repo-what">{repo.description ? typeset(repo.description) : ""}</span>
              <span className="rf-lang">{repo.language ?? ""}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Contact data={data} />
    </Shell>
  );
}
