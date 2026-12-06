// Writes life/anime.snapshot.json from the public AniList API, which needs no key.
// The page shows this saved copy first and replaces it with a live answer when one arrives.
// Run: node src/prototypes/redesign/tools/snapshot-anime.mjs [anilist-user]
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const out = fileURLToPath(new URL("../life/anime.snapshot.json", import.meta.url));
const source = readFileSync(fileURLToPath(new URL("../life/anime-data.ts", import.meta.url)), "utf8");
// The query lives in one place, the module the page reads it from.
const query = /ANIME_QUERY = `([^`]+)`/.exec(source)?.[1];
if (!query) {
  console.error("Could not find ANIME_QUERY in life/anime-data.ts; snapshot left unchanged.");
  process.exit(1);
}

function userFromLinks() {
  const links = JSON.parse(readFileSync(fileURLToPath(new URL("../../../../data/links.json", import.meta.url)), "utf8"));
  const link = links.items.find((item) => item.icon === "anilist");
  return link ? new URL(link.url).pathname.split("/").filter(Boolean).pop() : undefined;
}

const user = process.argv[2] ?? userFromLinks();
if (!user) {
  console.error("No AniList link in data/links.json and no user given; snapshot left unchanged.");
  process.exit(1);
}

const res = await fetch("https://graphql.anilist.co", {
  method: "POST",
  headers: { "Content-Type": "application/json", Accept: "application/json" },
  body: JSON.stringify({ query, variables: { name: user } }),
});
const body = res.ok ? await res.json() : null;
if (!body?.data?.MediaListCollection) {
  console.error(`AniList answered ${res.status} without a list; snapshot left unchanged.`);
  process.exit(1);
}

writeFileSync(out, JSON.stringify({ user, fetched_at: new Date().toISOString(), data: body.data }) + "\n");
const entries = body.data.MediaListCollection.lists.flatMap((list) => list.entries);
console.log(`Wrote ${entries.length} entries for ${user} to ${out}`);
