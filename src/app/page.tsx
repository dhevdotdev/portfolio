import { SiteBackdrop } from "@/components/backdrop/site-backdrop";
import { CommandPalette } from "@/components/layout/command-palette";
import { SectionRail } from "@/components/layout/section-rail";
import { RepoFeedProvider } from "@/components/repo-feed";
import { About } from "@/components/sections/about";
import { Contact } from "@/components/sections/contact";
import { Education } from "@/components/sections/education";
import { Hero } from "@/components/sections/hero";
import { Notable } from "@/components/sections/notable";
import { Repositories } from "@/components/sections/repositories";
import { Stack } from "@/components/sections/stack";
import { Work } from "@/components/sections/work";
import {
  getAbout,
  getAchievements,
  getEducation,
  getExperience,
  getIdentity,
  getLinks,
  getSkills,
} from "@/lib/data";
import type { SectionCounts } from "@/lib/sections";
import repoSnapshot from "@/snapshots/github-repos.json";

export default function Home() {
  const identity = getIdentity();
  const about = getAbout();
  const experience = getExperience();
  const education = getEducation();
  const achievements = getAchievements();
  const skills = getSkills();
  const links = getLinks();

  // The repository count is added in the browser, where the list may be newer than the build.
  const counts: SectionCounts = {
    work: experience.items.length,
    education: education.items.length,
    notable: achievements.items.length,
    stack: skills.groups.reduce((total, group) => total + group.items.length, 0),
  };

  return (
    <RepoFeedProvider snapshot={repoSnapshot}>
      <a className="skip-link" href="#about">
        Skip to the content
      </a>
      <div className="page">
        <Hero identity={identity} />

        <div className="layout wrap">
          <SectionRail counts={counts} />
          <main className="main">
            <About about={about} links={links} />
            {/* The page is static, so "now" is when it was built: also when "Present" was last true. */}
            <Work experience={experience} education={education} skills={skills} now={new Date()} />
            <Education education={education} />
            <Notable achievements={achievements} />
            <Stack skills={skills} />
            <Repositories />
            <Contact identity={identity} links={links} />
          </main>
        </div>
      </div>
      <CommandPalette data={{ identity, experience, links }} />
      <SiteBackdrop />
    </RepoFeedProvider>
  );
}
