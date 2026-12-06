"use client";

import { describeAnime, useAnime } from "../life/anime";
import { AnimeYear, PastimeRecords, pastimes } from "../life/life";
import { CareerTrace, PageTrace } from "../ref/a";
import {
  About,
  Contact,
  Education,
  Jobs,
  Notable,
  RepoIndex,
  Section,
  Shell,
  SourceNote,
  StackSection,
  baseSections,
  type RefSection,
} from "../ref/kit";
import { describeSource, useRepoFeed, type PortfolioData } from "../shared";
import "./trace.css";

/**
 * Trace B, a second trace. Trace as it is, with one section added straight after Work and built
 * the way Work is: a chart to scale, then records. The chart is the last year of anime, a span
 * per title from the day it was started to the day it was finished.
 */
export function TraceB({ data }: { data: PortfolioData }) {
  const { repos, source } = useRepoFeed(data.snapshot);
  const feed = useAnime(data.anime, data.builtAt);
  const list = pastimes(data);

  const sections: RefSection[] = baseSections(data, repos.length).flatMap((section) =>
    section.id === "work" && list.length > 0
      ? [section, { id: "off-the-clock", label: "Off the clock", count: list.length }]
      : [section],
  );

  return (
    <Shell data={data} variant="tb" sections={sections} repos={repos} footer={<PageTrace />}>
      <About data={data} />

      <Section id="work" title="Work">
        <CareerTrace data={data} />
        <Jobs data={data} />
      </Section>

      {list.length > 0 && (
        <Section
          id="off-the-clock"
          title="Off the clock"
          aside={data.anime && <SourceNote live={feed.source.kind === "live"}>{describeAnime(feed, data.anime)}</SourceNote>}
        >
          {feed.anime && <AnimeYear anime={feed.anime} now={feed.now} />}
          <PastimeRecords list={list} anime={feed.anime} />
        </Section>
      )}

      <Education data={data} />
      <Notable items={data.achievements.items} />
      <StackSection data={data} />

      <Section
        id="repositories"
        title="Repositories"
        aside={<SourceNote live={source.kind === "live"}>{describeSource(source, data.snapshot)}</SourceNote>}
      >
        <RepoIndex repos={repos} />
      </Section>

      <Contact data={data} />
    </Shell>
  );
}
