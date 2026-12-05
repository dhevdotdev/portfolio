// Writes repos.snapshot.json from the public GitHub API.
// The page shows this snapshot first and replaces it with a live fetch when one succeeds.
// Run: node src/prototypes/redesign/tools/snapshot-repos.mjs [github-user]
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const user = process.argv[2] ?? "dhevdotdev";
const out = fileURLToPath(new URL("../repos.snapshot.json", import.meta.url));

const res = await fetch(
  `https://api.github.com/users/${user}/repos?sort=pushed&per_page=30&type=owner`,
  { headers: { Accept: "application/vnd.github+json" } },
);
if (!res.ok) {
  console.error(`GitHub API answered ${res.status}; snapshot left unchanged.`);
  process.exit(1);
}

const repos = (await res.json()).map((r) => ({
  name: r.name,
  description: r.description,
  html_url: r.html_url,
  homepage: r.homepage || null,
  language: r.language,
  stargazers_count: r.stargazers_count,
  pushed_at: r.pushed_at,
  topics: r.topics ?? [],
  fork: r.fork,
}));

writeFileSync(out, JSON.stringify({ user, fetched_at: new Date().toISOString(), repos }, null, 2) + "\n");
console.log(`Wrote ${repos.length} repos to ${out}`);
