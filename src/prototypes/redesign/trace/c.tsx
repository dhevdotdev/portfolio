"use client";

import type { ReactNode } from "react";
import type { AnimeTitle } from "../life/anime-data";
import { describeAnime, useAnime } from "../life/anime";
import { AnimeYear, PastimeList, linked, pastimes, shortDay } from "../life/life";
import { CareerTrace, PageTrace } from "../ref/a";
import {
  EducationRecords,
  Jobs,
  NotableRecords,
  Part,
  RepoIndex,
  Section,
  Shell,
  SourceNote,
  StackSection,
  reachLinks,
  type RefSection,
} from "../ref/kit";
import { describeSource, resumePath, typeset, useRepoFeed, type PortfolioData, type Repo } from "../shared";
import "./trace.css";

const ON = "On the clock";
const OFF = "Off the clock";

/** The two newest things: the repository pushed to last, and the anime finished last. */
function Lately({ repo, anime }: { repo: Repo | undefined; anime: AnimeTitle | undefined }) {
  if (!repo && !anime) return null;
  return (
    <aside className="tc-lately" aria-labelledby="tc-h-lately">
      <h3 id="tc-h-lately">Lately</h3>
      <dl>
        {repo && (
          <div>
            <dt>last push</dt>
            <dd>
              <a className="rf-link" href={repo.html_url} target="_blank" rel="noopener noreferrer">
                {repo.name}
              </a>
              {repo.description && <span>{typeset(repo.description)}</span>}
            </dd>
          </div>
        )}
        {anime && (
          <div>
            <dt>{anime.finished ? "last watched" : "watching"}</dt>
            <dd>
              <a className="rf-link" href={anime.url} target="_blank" rel="noopener noreferrer">
                {anime.title}
              </a>
              <span>{anime.finished ? `Finished ${shortDay(anime.finished)}` : `Since ${shortDay(anime.started ?? "")}`}</span>
            </dd>
          </div>
        )}
      </dl>
    </aside>
  );
}

/** "GitHub and LinkedIn", each a link. */
function inSentence(items: ReactNode[]): ReactNode[] {
  return items.flatMap((item, i) => (i === 0 ? [item] : [i === items.length - 1 ? " and " : ", ", item]));
}

/**
 * Trace C, two halves. The page below About is split into On the clock and Off the clock, named
 * in the index and in the page, and the second half is as built as the first: the side projects
 * move into it, with a year of anime drawn to scale. Education, the paper and the award fold
 * into one section, and the resume is a word in a sentence.
 */
export function TraceC({ data }: { data: PortfolioData }) {
  const { identity, experience, education, achievements, skills, about } = data;
  const { repos, source } = useRepoFeed(data.snapshot);
  const feed = useAnime(data.anime, data.builtAt);
  const list = pastimes(data);

  const sections: RefSection[] = [
    { id: "about", label: "About", count: null },
    { id: "work", label: "Work", count: experience.items.length, group: ON },
    { id: "background", label: "Background", count: education.items.length + achievements.items.length, group: ON },
    { id: "stack", label: "Stack", count: skills.groups.reduce((n, g) => n + g.items.length, 0), group: ON },
    { id: "projects", label: "Side projects", count: repos.length, group: OFF },
    ...(list.length > 0 ? [{ id: "watching", label: "Watching, reading", count: list.length, group: OFF }] : []),
    { id: "contact", label: "Contact", count: null },
  ];

  const reach = reachLinks(data.links.items).map((link) => (
    <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">
      {link.label}
    </a>
  ));

  return (
    <Shell data={data} variant="tc" sections={sections} repos={repos} footer={<PageTrace />}>
      <Section id="about" title="About">
        <div className="tc-about">
          <div className="tc-statement">
            {about.paragraphs.map((p) => (
              <p key={p}>{linked(typeset(p), list)}</p>
            ))}
          </div>
          <Lately repo={repos[0]} anime={feed.anime?.dated[0]} />
        </div>
      </Section>

      <Part id="on" title={ON}>
        <Section id="work" title="Work">
          <CareerTrace data={data} />
          <Jobs data={data} />
        </Section>

        <Section id="background" title="Background">
          <EducationRecords data={data} />
          <NotableRecords items={achievements.items} />
        </Section>

        <StackSection data={data} />
      </Part>

      <Part id="off" title={OFF}>
        <Section
          id="projects"
          title="Side projects"
          aside={<SourceNote live={source.kind === "live"}>{describeSource(source, data.snapshot)}</SourceNote>}
        >
          <RepoIndex repos={repos} />
        </Section>

        {list.length > 0 && (
          <Section
            id="watching"
            title="Watching, reading"
            aside={data.anime && <SourceNote live={feed.source.kind === "live"}>{describeAnime(feed, data.anime)}</SourceNote>}
          >
            {feed.anime && <AnimeYear anime={feed.anime} now={feed.now} limit={8} />}
            <PastimeList list={list} anime={feed.anime} />
          </Section>
        )}
      </Part>

      <Section id="contact" title="Contact">
        <p className="rf-email">
          <a href={`mailto:${identity.email}`}>{identity.email}</a>
        </p>
        <p className="tc-also">
          {reach.length > 0 && <>Also on {inSentence(reach)}. </>}
          The <a href={resumePath(identity)}>resume</a> is a PDF.
        </p>
      </Section>
    </Shell>
  );
}
