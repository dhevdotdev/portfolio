import { escapeRegExp, isOpen } from "./format";
import type { ExperienceItem, Role, Skills } from "./types";

export interface RoleStep extends Role {
  /** The role held now. */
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

/** True when the text names the skill as a whole word. Two-letter names such as Go match case. */
function mentions(text: string, skill: string): boolean {
  const flags = skill.length <= 2 ? "" : "i";
  return new RegExp(`(^|[^A-Za-z0-9])${escapeRegExp(skill)}(?![A-Za-z0-9])`, flags).test(text);
}

/** The skills a job's role and description name, in the order data/skills.json lists them. */
export function skillsUsedIn(job: ExperienceItem, skills: Skills): string[] {
  const text = `${job.role} ${job.description}`;
  return skills.groups.flatMap((group) => group.items).filter((skill) => mentions(text, skill));
}
