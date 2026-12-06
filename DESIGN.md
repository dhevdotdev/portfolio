---
version: alpha
name: dhev.dev
description: Dhev Sabharish's personal site. One dark page that reads like an engineering tool, with the career drawn to scale as spans on a time axis.
colors:
  base: "#1e1e2e"
  mantle: "#181825"
  crust: "#11111b"
  surface0: "#313244"
  surface1: "#45475a"
  overlay1: "#7f849c"
  overlay2: "#9399b2"
  subtext0: "#a6adc8"
  subtext1: "#bac2de"
  text: "#cdd6f4"
  primary: "#fab387"
  green: "#a6e3a1"
  blue: "#89b4fa"
  mauve: "#cba6f7"
typography:
  hero-name:
    fontFamily: Martian Mono
    fontSize: 7rem
    fontWeight: 700
    lineHeight: 0.92
    letterSpacing: -0.045em
  section-heading:
    fontFamily: Martian Mono
    fontSize: 1.125rem
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: -0.03em
  record-title:
    fontFamily: Instrument Sans
    fontSize: 1.5rem
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.02em
  body:
    fontFamily: Instrument Sans
    fontSize: 1.0625rem
    lineHeight: 1.6
  ui:
    fontFamily: Instrument Sans
    fontSize: 0.9375rem
  mono:
    fontFamily: Martian Mono
    fontSize: 0.8125rem
  mono-s:
    fontFamily: Martian Mono
    fontSize: 0.75rem
rounded:
  focus: 3px
  badge: 0.3125rem
  chip: 0.5rem
  dialog: 0.75rem
spacing:
  gutter: 2rem
  content: 80rem
  rail: 13rem
  when: 11.5rem
  gap: 2.5rem
---

## Overview

dhev.dev is the personal site of Dhev Sabharish, a developer in Chennai. It is about the person, not a job application or a career dossier. The same content also runs as a terminal app over SSH (`ssh ssh.dhev.dev`), and both read `data/*.json`.

The direction is called Trace. The page is an engineering tool, not a terminal emulator: no prompts, no fake shell output, no boot screen. One element is loud, the name. One thing is drawn instead of written, the career as spans on a time axis, to scale, the way a tracer draws a request. Everything else is quiet records between hairlines.

## Colors

The palette is a subset of Catppuccin Mocha, written in hex so it matches the SSH app's theme (`ssh/internal/theme/theme.go`). The CSS names each colour as Catppuccin does; `primary` here is `--peach` there.

- `base` is the page. `mantle` is a surface raised off it: the command chip and search. `crust` is text set on `primary`.
- `surface0` draws hairlines and the chart's year rules. `surface1` draws borders and resting link underlines.
- `text` is for the name, headings, titles and names of things. `subtext1` is prose. `subtext0` is secondary text and most mono text. `overlay1` and `overlay2` are for marks that should recede: separators, counts, the dot beside a saved list.
- `primary` means "now" and "look here": the cursor, the focus ring, the section being read, a span still open, the underline of the address, the selected row in search.
- `green` means current or live, and it carries that meaning without words: the role held now and its bar, the dot beside a live repository list, a copy that worked.
- `blue` is a link in mono text. `mauve` underlines the personal links in About and nothing else.

Text on `base` keeps at least 4.5:1. The lowest pair in use is `overlay2` on `base`, at 5.8:1.

## Typography

Two families. Martian Mono, at 112.5% width and weight 700, is the voice of the name and the section headings. At regular width it sets data: dates, labels, the index, repository names. Instrument Sans sets everything that is read as prose, and the titles of records.

The hero name is the largest thing on the page by a wide margin. It scales with the viewport from 2.5rem up to the `hero-name` size and never wraps. Section headings stay small, at `section-heading`, so nothing competes with the name. Mono runs wide, so its sizes sit a step under the sans sizes beside them.

Quotes and apostrophes from the data are set as typographic ones. Dates never break inside ("Jun 2024" stays together).

## Layout

One page, one centred column up to `content` wide with a `gutter` each side. The hero has the first screen to itself, then the sections come in this order: About, Work, Education, Notable, Stack, Repositories, Contact.

- The hero is at least the small viewport tall (`100svh`), so nothing hides under a phone's toolbars, and its text sits centred in that height. About starts below the fold at every size. On a screen too short to hold the text, the hero grows and the page scrolls.
- From 62rem up, an index `rail` wide stays beside the sections as they scroll. Below that it is a list above them.
- A record puts when, or what kind, in a `when`-wide column on the left and the thing itself on the right, `gap` apart. The career chart uses the same two columns, so a span starts where the text of each job starts. Below 48rem both stack into one column.
- Sections are separated by a hairline and generous space, never by cards.
- Repositories are a small part of the page: every repository on one line, in columns read downwards, with no stars and no dates.

The page must not scroll sideways at any width down to 320px.

## Elevation & Depth

The page is flat. Hairlines and space do the separating. The only shadow is under search, which is the only thing that sits above the page.

## Shapes

Edges are square by default: bars, rules, the cursor. Only things you press are rounded, at `chip` for the command chip and `badge` for what sits inside it. Search uses `dialog`. The focus ring uses `focus`.

## Components

- **Hero.** The name on two lines with a block cursor, the tagline, one meta line (title, city, the live local time there), then the ssh command as the main action with the resume and the address beside it. The whole name is in the HTML as the page's `h1`. At the foot of the screen a small mono link, a chevron and "About", says the page goes on and leads to the first section. It is left out when the screen is under 30rem tall, where the page visibly runs off the bottom anyway. It fades out as soon as the reader scrolls, since from there the index and the section heading say the same thing.
- **Command chip.** The whole chip is the button. Its badge reads "copy", then "copied" in `green` for a moment. This is the only place the ssh command is offered.
- **Index.** Each section with how many entries it holds. The one being read is marked in `primary`.
- **Section.** A hairline, a small heading, an optional note beside the heading, then content.
- **Record.** One job, school, paper or award.
- **Career chart.** One span per degree, job and role on a shared time axis, from the January of the earliest year to the day the page was built. A span still open runs to the right edge and is `primary`; the role held now is `green`. A date known only to the year fades out at that end instead of pretending to a month.
- **Roles.** A job with more than one title lists them newest first, with dates. The current one is `green`. The progression is read from the titles and dates.
- **Repository index.** The list is the saved copy until GitHub answers, and stays the saved copy when it refuses. A note beside the heading says which, in one sentence.
- **Search.** A hidden extra: it opens only on Cmd K or Ctrl K, and nothing on the page points to it. On one page of seven sections the index is the way around, so a visible search control only repeated it.

## Motion

Two things play once, as CSS over content that is already there, and one thing moves for as long as the page is open.

- The name types itself in on load, one character every 50ms, and the cursor then blinks for good. This is wanted: do not remove it for accessibility. Under reduced motion the name is simply there beside a steady cursor.
- The career spans draw in order the first time the chart scrolls into view. If the chart is already on screen when the page arrives, or under reduced motion, or without script, they are simply there.
- Behind the whole page, a slow field of the page's own monospace glyphs (`. : + * #`) drifts like cloud cover, drawn from a noise field on a canvas fixed to the viewport (`src/components/backdrop/`). It is at full strength on the hero's screen and thins out below it. It fills the empty space, the margins and the gaps between sections, and keeps clear of everything that is read, so the content scrolls over it like a page over a desk. Scrolling stirs it: each pixel scrolled adds a little drift. It is chosen because it is subtle: it gives the page life without competing with the name.

Feedback to an action is short: the chip presses in, search fades in over 160ms. Nothing else animates. No section fades or slides in.

### The backdrop

Six backdrops were tried behind the full-screen hero: plain, a tracer streaming spans, glyphs, contour lines, the GitHub contribution calendar, and the sun's path over Chennai. Glyphs was chosen and then extended from the hero to the whole page; the rest were deleted and stay in git history at commit 9e9cd4d.

The backdrop has to keep these rules:

- Text keeps 4.5:1 against the brightest thing drawn behind it. Near each line of text, each control and each bar of the chart, the field dims to its faintest shade instead of stopping, so it carries on behind what is read and has no edge there. An empty patch around a block reads as a box of a different colour. The sticky index is treated the same way wherever it sits, and the About cue only while it shows.
- Under reduced motion it is one still frame.
- It draws at 16 frames a second, stops in a hidden tab, and repaints on scroll only to keep text clear.
- It is drawn on a 2D canvas with a capped pixel count. No WebGL.
- It takes no part in layout, so nothing shifts when it arrives, and the hero is complete without it.
- It uses only the colours above.
- It is not a gradient blob or a particle field. It should look like it belongs to this page.

## In the terminal

The SSH app (`ssh/`) is the same page in a terminal, and the rules above hold there. What changes is the means.

- The name is still the one loud thing. Where the screen has room it is set large in block characters, five dots by seven to a letter. It types in the same way, with the same cursor.
- The hero fills the first screen and ends with the same cue. Its note reads "This site also runs in your browser." Down from the hero goes to About.
- Each section has a screen to itself, and the index moves between them: tab and shift+tab step through, 1 to 6 jump. A section longer than the screen scrolls inside it, and only then does the footer offer scrolling. It is not one long page scrolled row by row: over SSH every row redrawn crosses the network, and a long scroll felt slow where switching screens is instant.
- The index stands beside the page from 96 columns up and lies across the top below that. The section being read has a `primary` bar beside it, or a heavy `primary` rule under it.
- The career chart is drawn with line characters on the same axis, to half a column. An end dated to the year thins and breaks up over one year.
- A terminal cannot hang a link on a word, so the personal links follow the About text as a short list: the words that name them, then the address.
- There is no repository list. The app reads `data/*.json` only.
- Nothing is painted behind the text: the visitor's terminal keeps its own background, so the app sits in it like any other program. A painted page colour never matched the terminal around it, and most terminals do not tell an SSH server they can show it exactly. Terminals with fewer colours get chosen stand-ins, and one with none gets plain text, so nothing may depend on colour alone: the current role also reads "Present", and the section being read is marked by a glyph.
- It does not dress up as a shell either: no prompts and no fake commands.

## Do's and Don'ts

- Do build work entries only from `description`, `role` and `roles` in `data/experience.json`.
- Do put Trakt, AniList and Hardcover in About, as links on the words that name them ("art films", "anime", "reading"). They are `personal` in `data/links.json`.
- Do keep the full name in the HTML and the page readable without JavaScript.
- Don't dress the page as a terminal: no prompts, no `whoami`, no boot sequence, no fake command output.
- Don't add resume metrics, highlights or before-and-after numbers.
- Don't write "Promoted", "Promoted from" or "Joined" anywhere. The roles and their dates say it.
- Don't offer the ssh command anywhere but the hero.
- Don't list the personal links in Contact. Contact is the address, GitHub, LinkedIn and the resume.
- Don't make section headings large.
- Don't show stars or last-push dates for repositories.
- Don't bring back the "This page load, traced" footer, which drew the page's own load as spans. It was built and removed.
