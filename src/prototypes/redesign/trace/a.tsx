"use client";

import { describeAnime, useAnime } from "../life/anime";
import { AboutLinked, LANE_NOTE, OffClockLane, pastimes } from "../life/life";
import { CareerTrace, PageTrace } from "../ref/a";
import {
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
 * Trace A, one axis. Nothing personal gets a section of its own: it is woven into what is
 * already there. The career chart becomes a timeline with a second group of rows under the jobs,
 * off the clock, on the same years, and About links the films and anime it mentions.
 */
export function TraceA({ data }: { data: PortfolioData }) {
  const { repos, source } = useRepoFeed(data.snapshot);
  const feed = useAnime(data.anime, data.builtAt);
  const list = pastimes(data);

  const sections: RefSection[] = baseSections(data, repos.length).flatMap((section) =>
    section.id === "work" ? [{ id: "timeline", label: "Timeline", count: null }, section] : [section],
  );

  return (
    <Shell data={data} variant="ta" sections={sections} repos={repos} footer={<PageTrace />}>
      <AboutLinked data={data} />

      <Section
        id="timeline"
        title="Timeline"
        aside={data.anime && <SourceNote live={feed.source.kind === "live"}>{describeAnime(feed, data.anime)}</SourceNote>}
      >
        <CareerTrace
          data={data}
          lane={list.length > 0 ? (axis) => <OffClockLane axis={axis} anime={feed.anime} list={list} /> : undefined}
          laneNote={feed.anime ? LANE_NOTE : undefined}
        />
      </Section>

      <Section id="work" title="Work">
        <Jobs data={data} />
      </Section>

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
