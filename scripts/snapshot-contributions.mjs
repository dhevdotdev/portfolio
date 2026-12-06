// Saves the last year of the public GitHub contribution calendar to
// src/snapshots/github-contributions.json: one digit per day, 0 (nothing) to 4 (most).
// GitHub's API needs a token for this, so it reads the calendar the profile page shows.
// Run: bun run snapshot:contributions [github-user]
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const user = process.argv[2] ?? "dhevdotdev";
const out = fileURLToPath(new URL("../src/snapshots/github-contributions.json", import.meta.url));

const res = await fetch(`https://github.com/users/${user}/contributions`, {
  headers: { "X-Requested-With": "XMLHttpRequest" },
});
if (!res.ok) {
  console.error(`GitHub answered ${res.status}; the saved copy is unchanged.`);
  process.exit(1);
}

const html = await res.text();
const days = [...html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="([0-4])"/g)]
  .map(([, date, level]) => ({ date, level }))
  .sort((a, b) => a.date.localeCompare(b.date));
if (days.length < 300) {
  console.error(`Found ${days.length} days in the calendar, expected about 365; the saved copy is unchanged.`);
  process.exit(1);
}

const snapshot = {
  user,
  fetched_at: new Date().toISOString(),
  from: days[0].date,
  to: days[days.length - 1].date,
  levels: days.map((day) => day.level).join(""),
};
writeFileSync(out, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(`Saved ${days.length} days (${snapshot.from} to ${snapshot.to}) to ${out}`);
