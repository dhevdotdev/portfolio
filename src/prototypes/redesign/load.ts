import {
  getAbout,
  getAchievements,
  getEducation,
  getExperience,
  getIdentity,
  getLinks,
  getSkills,
} from "@/lib/data";
import type { Links } from "@/lib/types";
import { anilistUser, parseAnime, type AnimeSeed, type AnimeSnapshot } from "./life/anime-data";
import animeSnapshot from "./life/anime.snapshot.json";
import snapshot from "./repos.snapshot.json";
import type { PortfolioData } from "./shared";

/** The saved anime list for the AniList account the links name, or null when they name none. */
function loadAnime(links: Links): AnimeSeed | null {
  const link = links.items.find((item) => item.icon === "anilist");
  const user = link ? anilistUser(link.url) : null;
  if (!user) return null;
  const saved: AnimeSnapshot = animeSnapshot;
  // A saved copy of some other account says nothing about this one.
  const anime = saved.user === user ? parseAnime(saved.data) : null;
  return { user, fetchedAt: saved.fetched_at, anime };
}

/** Reads data/*.json at build time, the same files the production page and the SSH app read. */
export function loadPortfolio(): PortfolioData {
  const links = getLinks();
  return {
    identity: getIdentity(),
    about: getAbout(),
    experience: getExperience(),
    education: getEducation(),
    achievements: getAchievements(),
    skills: getSkills(),
    links,
    snapshot,
    anime: loadAnime(links),
    builtAt: new Date().toISOString(),
  };
}
