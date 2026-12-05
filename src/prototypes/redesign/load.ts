import {
  getAbout,
  getAchievements,
  getEducation,
  getExperience,
  getIdentity,
  getLinks,
  getSkills,
} from "@/lib/data";
import snapshot from "./repos.snapshot.json";
import type { PortfolioData } from "./shared";

/** Reads data/*.json at build time, the same files the production page and the SSH app read. */
export function loadPortfolio(): PortfolioData {
  return {
    identity: getIdentity(),
    about: getAbout(),
    experience: getExperience(),
    education: getEducation(),
    achievements: getAchievements(),
    skills: getSkills(),
    links: getLinks(),
    snapshot,
    builtAt: new Date().toISOString(),
  };
}
