"use client";

import { useEffect, useState } from "react";
import { dayMonthYear } from "../shared";
import { ANILIST_API, ANIME_QUERY, parseAnime, type Anime, type AnimeSeed } from "./anime-data";

/** Where the anime list on screen came from. */
export type AnimeSource =
  | { kind: "checking" }
  | { kind: "live"; ms: number }
  | { kind: "saved"; reason: string };

export interface AnimeFeed {
  /** Null when there is neither a saved copy nor a live answer: the page then shows links only. */
  anime: Anime | null;
  source: AnimeSource;
  /** The moment the list is true for, in ms: when the page was built, then when AniList answered. */
  now: number;
}

/**
 * The anime list: the build-time copy until a live answer replaces it, and still the copy when
 * AniList refuses or cannot be reached. Without script the copy is what renders.
 */
export function useAnime(seed: AnimeSeed | null, builtAt: string): AnimeFeed {
  const [feed, setFeed] = useState<AnimeFeed>(() => ({
    anime: seed?.anime ?? null,
    source: { kind: "checking" },
    now: Date.parse(builtAt),
  }));
  const user = seed?.user;

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    const started = performance.now();
    const keep = (reason: string) => setFeed((was) => ({ ...was, source: { kind: "saved", reason } }));
    fetch(ANILIST_API, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query: ANIME_QUERY, variables: { name: user } }),
    })
      .then((r): Promise<unknown> => (r.ok ? r.json() : Promise.reject(new Error(`AniList answered ${r.status}`))))
      .then((body) => {
        const data = typeof body === "object" && body !== null && "data" in body ? body.data : null;
        const live = parseAnime(data);
        if (!live) return keep("AniList returned no list");
        setFeed({ anime: live, source: { kind: "live", ms: Math.round(performance.now() - started) }, now: Date.now() });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const refused = error instanceof Error && error.message.startsWith("AniList answered");
        keep(refused ? error.message : "AniList could not be reached");
      });
    return () => controller.abort();
  }, [user]);

  return feed;
}

/** One sentence on where the anime list came from. */
export function describeAnime(feed: AnimeFeed, seed: AnimeSeed | null): string {
  const { source } = feed;
  if (source.kind === "live") return `Live from the AniList API, answered in ${source.ms} ms.`;
  const tail = source.kind === "checking" ? "Asking AniList for a newer one." : `${source.reason}.`;
  if (!seed?.anime) return source.kind === "checking" ? "Asking AniList." : tail;
  return `Saved copy from ${dayMonthYear.format(new Date(seed.fetchedAt))}. ${tail}`;
}
