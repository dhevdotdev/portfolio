export interface Identity {
  name: string;
  handle: string;
  domain: string;
  location: string;
  email: string;
  title: string;
  tagline: string;
  resume_url?: string;
}

export interface About {
  paragraphs: string[];
}

export interface Role {
  title: string;
  start: string;
  end: string;
}

export interface ExperienceItem {
  company: string;
  location: string;
  role: string;
  start: string;
  end: string;
  /** The titles held at the company, newest first. Absent when there was only one. */
  roles?: Role[];
  description: string;
}

export interface Experience {
  items: ExperienceItem[];
}

export interface EducationItem {
  institution: string;
  degree: string;
  cgpa: string;
  start: string;
  end: string;
}

export interface Education {
  items: EducationItem[];
}

export interface AchievementItem {
  type: "publication" | "award";
  title: string;
  venue: string;
  url?: string;
}

export interface Achievements {
  items: AchievementItem[];
}

export interface SkillGroup {
  label: string;
  items: string[];
}

export interface Skills {
  groups: SkillGroup[];
}

export interface LinkItem {
  label: string;
  url: string;
  icon: string;
  /** A record of what Dhev watches and reads, not a way to reach him. */
  personal?: boolean;
}

export interface Links {
  items: LinkItem[];
}

/** The fields of a GitHub repository the page shows or searches. */
export interface Repo {
  name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  topics: string[];
  fork: boolean;
}

/** The repository list saved by scripts/snapshot-repos.mjs. */
export interface RepoSnapshot {
  user: string;
  fetched_at: string;
  repos: Repo[];
}
