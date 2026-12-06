import { dateRange, isOpen, monthNumber } from "./format";
import type { Education, Experience } from "./types";

export interface CareerSpan {
  key: string;
  name: string;
  when: string;
  /** Where the span starts along the axis and how much of it it covers. Both 0 to 1. */
  at: number;
  length: number;
  /** One year as a share of the span's own length, which is how far an undated end fades. */
  fade: number;
  /** Still running: the span reaches the right edge of the chart, which is now. */
  open: boolean;
  /** A role inside the job above it. */
  child: boolean;
  /** Dated to the year only at this end, so its month is not known and the bar fades there. */
  fadeStart: boolean;
  fadeEnd: boolean;
}

export interface Career {
  /** The year the axis starts in. */
  from: number;
  /** One year as a share of the axis. */
  year: number;
  /** Each year on the axis with where it starts along it, 0 to 1. */
  ticks: { year: number; at: number }[];
  /** The degree, the jobs and the roles within them, oldest first. */
  spans: CareerSpan[];
}

/** A span in months since year 0. The end is exclusive, and `now` while the range is open. */
function monthsOf(start: string, end: string, now: number) {
  return {
    start: monthNumber(start, "start"),
    end: isOpen(end) ? now : monthNumber(end, "end") + 1,
    open: isOpen(end),
    fadeStart: !/^[A-Za-z]{3}/.test(start),
    fadeEnd: !isOpen(end) && !/^[A-Za-z]{3}/.test(end),
    when: dateRange(start, end),
  };
}

/**
 * The history as spans on one time axis that runs from the January of the earliest year to
 * `now`. Null when the data holds nothing to draw.
 */
export function buildCareer(education: Education, experience: Experience, now: Date): Career | null {
  const end = now.getUTCFullYear() * 12 + now.getUTCMonth() + now.getUTCDate() / 31;
  const groups = [
    ...education.items.map((school) => [
      { key: school.institution, name: school.degree, child: false, ...monthsOf(school.start, school.end, end) },
    ]),
    ...experience.items.map((job) => {
      const roles = (job.roles?.length ?? 0) > 1 ? (job.roles ?? []) : [];
      return [
        { key: job.company, name: job.company, child: false, ...monthsOf(job.start, job.end, end) },
        ...roles
          .map((role) => ({
            key: `${job.company} ${role.title}`,
            name: role.title,
            child: true,
            ...monthsOf(role.start, role.end, end),
          }))
          .sort((a, b) => a.start - b.start),
      ];
    }),
  ];
  const rows = groups.sort((a, b) => (a[0]?.start ?? 0) - (b[0]?.start ?? 0)).flat();
  if (rows.length === 0) return null;

  const start = Math.floor(Math.min(...rows.map((row) => row.start)) / 12) * 12;
  const total = end - start;
  const ticks: Career["ticks"] = [];
  for (let year = start / 12; year * 12 <= end; year += 1) {
    ticks.push({ year, at: (year * 12 - start) / total });
  }

  return {
    from: start / 12,
    year: 12 / total,
    ticks,
    spans: rows.map((row) => ({
      key: row.key,
      name: row.name,
      when: row.when,
      at: (row.start - start) / total,
      length: (row.end - row.start) / total,
      fade: 12 / (row.end - row.start),
      open: row.open,
      child: row.child,
      fadeStart: row.fadeStart,
      fadeEnd: row.fadeEnd,
    })),
  };
}
