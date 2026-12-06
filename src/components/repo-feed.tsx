"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { listedRepos, parseRepos, reposUrl, type RepoSource } from "@/lib/repos";
import type { Repo, RepoSnapshot } from "@/lib/types";

interface RepoFeed {
  repos: Repo[];
  source: RepoSource;
  snapshot: RepoSnapshot;
}

const RepoFeedContext = createContext<RepoFeed | null>(null);

/**
 * Repositories, newest push first, with where they came from: the saved copy until a live
 * answer replaces it, and still the saved copy when GitHub refuses or cannot be reached.
 * The index, the repository list and search all read the same list from here.
 */
export function RepoFeedProvider({ snapshot, children }: { snapshot: RepoSnapshot; children: ReactNode }) {
  const [repos, setRepos] = useState(() => listedRepos(snapshot.repos, snapshot.user));
  const [source, setSource] = useState<RepoSource>({ kind: "checking" });

  useEffect(() => {
    const controller = new AbortController();
    const started = performance.now();
    fetch(reposUrl(snapshot.user), {
      signal: controller.signal,
      headers: { Accept: "application/vnd.github+json" },
    })
      .then((res): Promise<unknown> => (res.ok ? res.json() : Promise.reject(new Error(`GitHub answered ${res.status}`))))
      .then((body) => {
        const live = listedRepos(parseRepos(body), snapshot.user);
        if (live.length === 0) {
          setSource({ kind: "snapshot", reason: "GitHub returned no repositories" });
          return;
        }
        setRepos(live);
        setSource({ kind: "live", ms: Math.round(performance.now() - started) });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const refused = error instanceof Error && error.message.startsWith("GitHub answered");
        setSource({ kind: "snapshot", reason: refused ? error.message : "GitHub could not be reached" });
      });
    return () => controller.abort();
  }, [snapshot.user]);

  const feed = useMemo(() => ({ repos, source, snapshot }), [repos, source, snapshot]);
  return <RepoFeedContext.Provider value={feed}>{children}</RepoFeedContext.Provider>;
}

export function useRepoFeed(): RepoFeed {
  const feed = useContext(RepoFeedContext);
  if (!feed) throw new Error("useRepoFeed needs a RepoFeedProvider above it");
  return feed;
}
