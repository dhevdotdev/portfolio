// Saves the public repository list to src/snapshots/github-repos.json.
// The page shows this copy first and replaces it with a live answer when GitHub gives one,
// so it is also what a visitor sees when GitHub refuses or cannot be reached.
// Run: bun run snapshot:repos [github-user]
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const user = process.argv[2] ?? "dhevdotdev";
const out = fileURLToPath(new URL("../src/snapshots/github-repos.json", import.meta.url));

const res = await fetch(`https://api.github.com/users/${user}/repos?sort=pushed&per_page=30&type=owner`, {
  headers: { Accept: "application/vnd.github+json" },
});
if (!res.ok) {
  console.error(`GitHub answered ${res.status}; the saved copy is unchanged.`);
  process.exit(1);
}

const body = await res.json();
if (!Array.isArray(body) || body.length === 0) {
  console.error("GitHub returned no repositories; the saved copy is unchanged.");
  process.exit(1);
}

// Only the fields the page reads (Repo in src/lib/types.ts).
const repos = body.map((repo) => ({
  name: repo.name,
  description: repo.description ?? null,
  html_url: repo.html_url,
  language: repo.language ?? null,
  topics: repo.topics ?? [],
  fork: repo.fork === true,
}));

writeFileSync(out, `${JSON.stringify({ user, fetched_at: new Date().toISOString(), repos }, null, 2)}\n`);
console.log(`Saved ${repos.length} repositories to ${out}`);
