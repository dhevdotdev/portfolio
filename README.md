# dhev.dev

Personal site, on the web and over SSH. Both read the same JSON files in `data/`.

- Web: [dhev.dev](https://dhev.dev)
- SSH: `ssh ssh.dhev.dev`

The design is recorded in [DESIGN.md](DESIGN.md).

## Web

A Next.js app, exported as static files (`output: "export"`) and served by Cloudflare from `out/`.

```bash
bun install
bun dev            # http://localhost:3000
bun run typecheck
bun run build      # writes out/
```

- `src/app` holds the one page, its layout and metadata, the 404 page, `robots.txt` and `sitemap.xml`.
- `src/components/sections` holds one component per section of the page, each with its stylesheet beside it.
- `src/components/layout` holds the section index and search. `src/components/ui` holds the pieces sections share.
- `src/lib` reads `data/*.json` and holds the logic with no markup in it, such as the career chart's arithmetic.

### Repository list

The page asks the GitHub API for the public repositories in the visitor's browser. Until GitHub answers, and whenever it refuses, the page shows the copy saved in `src/snapshots/github-repos.json`. Refresh that copy with:

```bash
bun run snapshot:repos
```

### Hero backdrop

What is drawn behind the hero is still being chosen. `src/components/sections/hero-backdrop` holds the options, and the bar at the foot of the home page switches between them, as do the number keys, the arrow keys and `?hero=<name>`. Once one is chosen, delete the other scenes, `picker.tsx` and `picker.css`.

One option draws the last year of the GitHub contribution calendar from the copy saved in `src/snapshots/github-contributions.json`. Refresh that copy with:

```bash
bun run snapshot:contributions
```

## SSH

A Bubble Tea app served over SSH with Wish. A push to `main` that touches `ssh/` or `data/` deploys it (`.github/workflows/deploy-ssh.yml`).

```bash
cd ssh
go run .
```

```bash
ssh localhost -p 2222
```

## Data

`data/*.json` is the content of both frontends: identity, about, experience, education, achievements, skills and links. A link marked `personal` is something Dhev watches or reads, shown in About and not in Contact.
