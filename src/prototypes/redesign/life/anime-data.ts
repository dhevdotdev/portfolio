/*
 * Reading the public AniList API. No "use client" here: the server page parses the saved copy
 * with the same functions the browser uses on a live answer.
 */

export const ANILIST_API = "https://graphql.anilist.co";

/** Every title on the list that was started, with its dates. Titles only planned are left out. */
export const ANIME_QUERY = `query ($name: String) {
  MediaListCollection(userName: $name, type: ANIME, status_not: PLANNING) {
    lists {
      isCustomList
      entries {
        status
        progress
        startedAt { year month day }
        completedAt { year month day }
        media { id duration siteUrl title { romaji english } }
      }
    }
  }
}`;

export interface AnimeTitle {
  title: string;
  url: string;
  /** ISO days (YYYY-MM-DD). The start is null when it was never recorded. */
  started: string | null;
  /** Null while it is still being watched. */
  finished: string | null;
}

export interface Anime {
  /** Titles started: finished, dropped, paused and still watching. */
  titles: number;
  finished: number;
  dropped: number;
  episodes: number;
  minutes: number;
  /** Titles with a finish date, and titles being watched now that have a start date. Newest first. */
  dated: AnimeTitle[];
}

/** What the saved copy holds: the API's answer, untouched. */
export interface AnimeSnapshot {
  user: string;
  fetched_at: string;
  data: unknown;
}

/** What the page starts from: the account, and its list as the saved copy has it. */
export interface AnimeSeed {
  user: string;
  fetchedAt: string;
  anime: Anime | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** An AniList fuzzy date as an ISO day, or null unless the year, month and day are all there. */
function isoDay(input: unknown): string | null {
  if (!isRecord(input)) return null;
  const { year, month, day } = input;
  if (typeof year !== "number" || typeof month !== "number" || typeof day !== "number") return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** The account a profile link points at: the last part of its path. */
export function anilistUser(profileUrl: string): string | null {
  try {
    return new URL(profileUrl).pathname.split("/").filter(Boolean).pop() ?? null;
  } catch {
    return null;
  }
}

/** Reads the API's answer. Null when it holds no list, so the caller keeps what it had. */
export function parseAnime(data: unknown): Anime | null {
  const collection = isRecord(data) ? data.MediaListCollection : null;
  const lists = isRecord(collection) && Array.isArray(collection.lists) ? collection.lists : null;
  if (!lists) return null;

  const seen = new Set<number>();
  const anime: Anime = { titles: 0, finished: 0, dropped: 0, episodes: 0, minutes: 0, dated: [] };
  for (const list of lists) {
    // A custom list repeats entries that already sit in a status list.
    if (!isRecord(list) || list.isCustomList === true || !Array.isArray(list.entries)) continue;
    for (const entry of list.entries) {
      const media = isRecord(entry) ? entry.media : null;
      if (!isRecord(entry) || !isRecord(media) || typeof media.id !== "number" || seen.has(media.id)) continue;
      seen.add(media.id);

      const progress = typeof entry.progress === "number" ? entry.progress : 0;
      anime.titles += 1;
      anime.episodes += progress;
      anime.minutes += progress * (typeof media.duration === "number" ? media.duration : 0);
      if (entry.status === "COMPLETED") anime.finished += 1;
      if (entry.status === "DROPPED") anime.dropped += 1;

      const names = isRecord(media.title) ? media.title : {};
      const title = typeof names.english === "string" ? names.english : names.romaji;
      if (typeof title !== "string" || typeof media.siteUrl !== "string") continue;
      const started = isoDay(entry.startedAt);
      const finished = isoDay(entry.completedAt);
      if (entry.status === "COMPLETED" && finished) {
        // A start after the finish is a slip of the hand on the list; the finish is the date kept.
        anime.dated.push({ title, url: media.siteUrl, started: started && started <= finished ? started : null, finished });
      } else if ((entry.status === "CURRENT" || entry.status === "REPEATING") && started) {
        anime.dated.push({ title, url: media.siteUrl, started, finished: null });
      }
    }
  }
  if (anime.titles === 0) return null;
  // Still watching sorts as newest; ISO days compare as text.
  anime.dated.sort((a, b) => (b.finished ?? "9999").localeCompare(a.finished ?? "9999"));
  return anime;
}

/** Days since the Unix epoch for an ISO day or a timestamp, in UTC. */
export function dayNumber(date: string | number): number {
  const ms = typeof date === "number" ? date : Date.parse(`${date.slice(0, 10)}T00:00:00Z`);
  return Math.floor(ms / 86_400_000);
}
