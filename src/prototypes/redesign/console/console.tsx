"use client";

import { Instrument_Sans, Martian_Mono } from "next/font/google";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  Hero,
  dateRange,
  formatPushed,
  hostAndPath,
  typeset,
  useCopy,
  useRepos,
  type PortfolioData,
  type Repo,
} from "../shared";
import "./console.css";

const mono = Martian_Mono({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--vc-mono",
  display: "swap",
});
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--vc-sans", display: "swap" });

type Action =
  | { kind: "link"; label: string; href: string; external: boolean }
  | { kind: "copy"; label: string; done: string; text: string };

interface Entry {
  id: string;
  group: string;
  title: string;
  hint: string;
  /** Lower-cased text the search runs over. */
  haystack: string;
  detail: ReactNode;
  action?: Action;
}

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** True when the text names the skill as a whole word. Two-letter names such as Go match case. */
function mentions(text: string, skill: string): boolean {
  const flags = skill.length <= 2 ? "" : "i";
  return new RegExp(`(^|[^A-Za-z0-9])${escapeRegExp(skill)}(?![A-Za-z0-9])`, flags).test(text);
}

function repoText(repo: Repo): string {
  const spaced = (s: string) => s.replace(/-/g, " ");
  return [repo.language ?? "", repo.description ?? "", spaced(repo.name), ...repo.topics.map(spaced)].join(" ");
}

/** A query matches when each of its words starts a word somewhere in the entry. */
function matches(entry: Entry, tokens: string[]): boolean {
  return tokens.every((t) => new RegExp(`(^|[^a-z0-9])${escapeRegExp(t)}`).test(entry.haystack));
}

function Highlight({ text, tokens }: { text: string; tokens: string[] }) {
  for (const token of tokens) {
    const found = new RegExp(`(^|[^a-z0-9])${escapeRegExp(token)}`, "i").exec(text);
    if (!found) continue;
    const start = found.index + found[1].length;
    return (
      <>
        {text.slice(0, start)}
        <mark>{text.slice(start, start + token.length)}</mark>
        {text.slice(start + token.length)}
      </>
    );
  }
  return <>{text}</>;
}

function Jump({ to, onJump, children }: { to: string; onJump: (id: string) => void; children: ReactNode }) {
  return (
    <button type="button" className="vc-jump" onClick={() => onJump(to)}>
      {children}
    </button>
  );
}

function useEntries(data: PortfolioData, repos: Repo[], onJump: (id: string) => void): Entry[] {
  return useMemo(() => {
    const { identity, about, experience, education, achievements, skills, links } = data;
    const entries: Entry[] = [];
    const hay = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" ").toLowerCase();

    const skillHome = new Map<string, string>();
    for (const group of skills.groups) {
      for (const item of group.items) skillHome.set(item, `stack-${slug(group.label)}`);
    }
    const allSkills = [...skillHome.keys()];
    const skillsIn = (text: string) => allSkills.filter((s) => mentions(text, s));

    const skillJumps = (found: string[]) =>
      found.length > 0 && (
        <p className="vc-refs">
          <span className="vc-refs-label">Stack</span>
          {found.map((s) => (
            <Jump key={s} to={skillHome.get(s) ?? ""} onJump={onJump}>
              {s}
            </Jump>
          ))}
        </p>
      );

    entries.push({
      id: "about",
      group: "About",
      title: identity.name,
      hint: identity.location,
      haystack: hay(identity.name, identity.title, identity.location, identity.tagline, ...about.paragraphs),
      detail: (
        <>
          <h4 className="vc-title">About</h4>
          <div className="vc-prose">
            {about.paragraphs.map((p) => (
              <p key={p}>{typeset(p)}</p>
            ))}
          </div>
        </>
      ),
    });

    for (const job of experience.items) {
      entries.push({
        id: slug(job.company),
        group: "Work",
        title: job.company,
        hint: dateRange(job.start, job.end),
        haystack: hay(job.company, job.role, job.location, job.description, job.start, job.end),
        detail: (
          <>
            <h4 className="vc-title">{job.company}</h4>
            <p className="vc-sub">{job.role}</p>
            <p className="vc-facts">
              {dateRange(job.start, job.end)}, {job.location}
            </p>
            <div className="vc-prose">
              <p>{typeset(job.description)}</p>
            </div>
            {skillJumps(skillsIn(`${job.role} ${job.description}`))}
          </>
        ),
      });
    }

    for (const school of education.items) {
      entries.push({
        id: slug(school.institution),
        group: "Education",
        title: school.institution,
        hint: dateRange(school.start, school.end),
        haystack: hay(school.institution, school.degree, school.start, school.end, "cgpa", school.cgpa),
        detail: (
          <>
            <h4 className="vc-title">{school.institution}</h4>
            <p className="vc-sub">{school.degree}</p>
            <p className="vc-facts">
              {dateRange(school.start, school.end)}, CGPA {school.cgpa}
            </p>
          </>
        ),
      });
    }

    for (const item of achievements.items) {
      entries.push({
        id: slug(item.title).slice(0, 40),
        group: "Notable",
        title: item.title,
        hint: item.type,
        haystack: hay(item.title, item.venue, item.type),
        action: item.url
          ? {
              kind: "link",
              label: item.type === "publication" ? "Read the paper" : "Open the link",
              href: item.url,
              external: true,
            }
          : undefined,
        detail: (
          <>
            <h4 className="vc-title vc-title-long">{typeset(item.title)}</h4>
            <p className="vc-sub">{item.venue}</p>
            <p className="vc-facts">{item.type}</p>
          </>
        ),
      });
    }

    for (const group of skills.groups) {
      const rows = group.items.map((item) => ({
        item,
        jobs: experience.items.filter((j) => mentions(`${j.role} ${j.description}`, item)),
        repos: repos.filter((r) => mentions(repoText(r), item)),
      }));
      entries.push({
        id: `stack-${slug(group.label)}`,
        group: "Stack",
        title: group.label,
        hint: group.items.join(", "),
        haystack: hay(group.label, ...group.items),
        detail: (
          <>
            <h4 className="vc-title">{group.label}</h4>
            <dl className="vc-skills">
              {rows.map(({ item, jobs, repos: used }) => (
                <div key={item}>
                  <dt>{item}</dt>
                  <dd>
                    {jobs.map((j) => (
                      <Jump key={j.company} to={slug(j.company)} onJump={onJump}>
                        {j.company}
                      </Jump>
                    ))}
                    {used.map((r) => (
                      <Jump key={r.name} to={`repo-${slug(r.name)}`} onJump={onJump}>
                        {r.name}
                      </Jump>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
            {rows.some((r) => r.jobs.length + r.repos.length > 0) && (
              <p className="vc-aside">Beside each skill: the jobs and repositories that name it.</p>
            )}
          </>
        ),
      });
    }

    for (const repo of repos) {
      const facts = [
        repo.language,
        repo.stargazers_count > 0 ? `${repo.stargazers_count} ${repo.stargazers_count === 1 ? "star" : "stars"}` : null,
        `pushed ${formatPushed(repo.pushed_at)}`,
      ].filter(Boolean);
      entries.push({
        id: `repo-${slug(repo.name)}`,
        group: "Repositories",
        title: repo.name,
        hint: repo.language ?? "",
        haystack: hay(repo.name, repo.name.replace(/-/g, " "), repo.description, repo.language, ...repo.topics),
        action: { kind: "link", label: "Open on GitHub", href: repo.html_url, external: true },
        detail: (
          <>
            <h4 className="vc-title">{repo.name}</h4>
            <p className="vc-facts">{facts.join(", ")}</p>
            {repo.description && (
              <div className="vc-prose">
                <p>{typeset(repo.description)}</p>
              </div>
            )}
            {skillJumps(skillsIn(repoText(repo)))}
            {repo.homepage && (
              <p className="vc-more">
                <a href={repo.homepage} target="_blank" rel="noopener noreferrer">
                  {hostAndPath(repo.homepage)}
                </a>
              </p>
            )}
          </>
        ),
      });
    }

    const sshCommand = `ssh ssh.${identity.domain}`;
    const resumePath = identity.resume_url ? new URL(identity.resume_url).pathname : "/resume.pdf";
    const contact: { title: string; hint: string; body: string; action: Action }[] = [
      {
        title: "Email",
        hint: identity.email,
        body: "Opens a new message in your mail app.",
        action: { kind: "link", label: `Email ${identity.email}`, href: `mailto:${identity.email}`, external: false },
      },
      {
        title: "Resume",
        hint: "PDF",
        body: "Opens the PDF.",
        action: { kind: "link", label: "Open the resume", href: resumePath, external: false },
      },
      {
        title: "This site over SSH",
        hint: sshCommand,
        body: "The same content as a terminal app. Paste the command into any shell.",
        action: { kind: "copy", label: "Copy the command", done: "Copied the command", text: sshCommand },
      },
      ...links.items.map((link) => ({
        title: link.label,
        hint: hostAndPath(link.url),
        body: hostAndPath(link.url),
        action: { kind: "link" as const, label: `Open ${link.label}`, href: link.url, external: true },
      })),
    ];
    for (const row of contact) {
      entries.push({
        id: `contact-${slug(row.title)}`,
        group: "Contact",
        title: row.title,
        hint: row.hint,
        haystack: hay(row.title, row.hint, "contact"),
        action: row.action,
        detail: (
          <>
            <h4 className="vc-title">{row.title}</h4>
            <div className="vc-prose">
              <p>{row.body}</p>
            </div>
          </>
        ),
      });
    }

    return entries;
  }, [data, repos, onJump]);
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10.5 10.5 14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function Index({ data }: { data: PortfolioData }) {
  const uid = useId();
  const repos = useRepos(data.snapshot);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState("about");
  const { copied, copy } = useCopy();
  /** The key hint beside the search field, known only once the platform is. */
  const [shortcut, setShortcut] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  // Where the pressed row sat on screen, so it can be kept there when a detail above it closes.
  const pressedTop = useRef<{ id: string; top: number } | null>(null);
  const scrollOnChange = useRef(false);

  const jump = useCallback((id: string) => {
    setQuery("");
    scrollOnChange.current = true;
    setActiveId(id);
    window.history.replaceState(null, "", `#${id}`);
  }, []);

  const entries = useEntries(data, repos, jump);
  const tokens = useMemo(() => query.toLowerCase().split(/\s+/).filter(Boolean), [query]);
  const shown = useMemo(
    () => (tokens.length === 0 ? entries : entries.filter((e) => matches(e, tokens))),
    [entries, tokens],
  );
  const active = shown.find((e) => e.id === activeId) ?? shown[0];
  const groups = useMemo(() => {
    const byGroup = new Map<string, Entry[]>();
    for (const entry of shown) byGroup.set(entry.group, [...(byGroup.get(entry.group) ?? []), entry]);
    return [...byGroup.entries()];
  }, [shown]);

  useEffect(() => {
    // Read once on arrival; later changes come from the reader. An id that names no entry
    // falls back to the first row where `active` is resolved.
    const fromHash = decodeURIComponent(window.location.hash.slice(1));
    if (fromHash) setActiveId(fromHash);
  }, []);

  useEffect(() => {
    setShortcut(/Mac|iPhone|iPad/.test(navigator.userAgent) ? "\u2318K" : "Ctrl K");
    // Only a chord opens the search: a bare key would fire for anyone dictating text.
    function onKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      e.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.scrollIntoView({ block: "center" });
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useLayoutEffect(() => {
    const row = document.getElementById(`${uid}-row-${active?.id}`);
    if (!row) return;
    const pressed = pressedTop.current;
    pressedTop.current = null;
    if (pressed && pressed.id === active?.id) {
      window.scrollBy(0, row.getBoundingClientRect().top - pressed.top);
    } else if (scrollOnChange.current) {
      row.scrollIntoView({ block: "nearest" });
    }
    scrollOnChange.current = false;
  }, [active?.id, uid]);

  function select(id: string) {
    setActiveId(id);
    window.history.replaceState(null, "", `#${id}`);
  }

  function run(action: Action | undefined) {
    if (!action) return;
    if (action.kind === "copy") copy(action.text);
    else if (action.external) window.open(action.href, "_blank", "noopener,noreferrer");
    else window.location.href = action.href;
  }

  function onInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    const at = shown.findIndex((entry) => entry.id === active?.id);
    const move = (to: number) => {
      const next = shown[Math.max(0, Math.min(shown.length - 1, to))];
      if (!next) return;
      e.preventDefault();
      scrollOnChange.current = true;
      select(next.id);
    };
    if (e.key === "ArrowDown") move(at + 1);
    else if (e.key === "ArrowUp") move(at - 1);
    else if (e.key === "Home" && query === "") move(0);
    else if (e.key === "End" && query === "") move(shown.length - 1);
    else if (e.key === "Enter") {
      e.preventDefault();
      run(active?.action);
    } else if (e.key === "Escape" && query !== "") {
      e.preventDefault();
      setQuery("");
    }
  }

  const position = active ? shown.findIndex((e) => e.id === active.id) + 1 : 0;

  return (
    <section className="vc-console" aria-labelledby={`${uid}-heading`}>
      <h2 id={`${uid}-heading`} className="vc-visually-hidden">
        Index
      </h2>

      <div className="vc-search">
        <SearchIcon />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            scrollOnChange.current = true;
          }}
          onKeyDown={onInputKeyDown}
          placeholder="Search work, stack and repositories"
          aria-label="Search this site"
          aria-controls={`${uid}-list`}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
        />
        {shortcut && <kbd className="vc-key vc-key-shortcut">{shortcut}</kbd>}
      </div>

      <div className="vc-body">
        <div className="vc-list" id={`${uid}-list`} ref={listRef}>
          {groups.map(([name, items]) => (
            <section key={name} aria-labelledby={`${uid}-g-${slug(name)}`}>
              <h3 className="vc-group" id={`${uid}-g-${slug(name)}`}>
                {name}
              </h3>
              <ul>
                {items.map((entry) => {
                  const isActive = entry.id === active?.id;
                  return (
                    <li key={entry.id}>
                      <button
                        type="button"
                        id={`${uid}-row-${entry.id}`}
                        className="vc-row"
                        aria-current={isActive ? "true" : undefined}
                        aria-expanded={isActive}
                        aria-controls={`${uid}-detail-${entry.id}`}
                        onClick={(e) => {
                          pressedTop.current = {
                            id: entry.id,
                            top: e.currentTarget.getBoundingClientRect().top,
                          };
                          select(entry.id);
                        }}
                        onDoubleClick={() => run(entry.action)}
                      >
                        <span className="vc-row-title">
                          <Highlight text={entry.title} tokens={tokens} />
                        </span>
                        <span className="vc-row-hint">
                          <Highlight text={entry.hint} tokens={tokens} />
                        </span>
                      </button>
                      <div
                        className="vc-detail"
                        id={`${uid}-detail-${entry.id}`}
                        role="region"
                        aria-label={entry.title}
                        hidden={!isActive}
                      >
                        {entry.detail}
                        {entry.action?.kind === "link" && (
                          <a
                            className="vc-action"
                            href={entry.action.href}
                            {...(entry.action.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                          >
                            {entry.action.label}
                          </a>
                        )}
                        {entry.action?.kind === "copy" && (
                          <button type="button" className="vc-action" onClick={() => run(entry.action)}>
                            {copied ? entry.action.done : entry.action.label}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          {shown.length === 0 && (
            <div className="vc-empty">
              <p>
                Nothing here matches <q>{query}</q>.
              </p>
              <p>Try a company, a skill or a repository name.</p>
              <button type="button" className="vc-action" onClick={() => setQuery("")}>
                Clear the search
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="vc-foot">
        <p className="vc-hints" aria-hidden="true">
          <span>
            <kbd className="vc-key">↑</kbd>
            <kbd className="vc-key">↓</kbd> move
          </span>
          {active?.action && (
            <span>
              <kbd className="vc-key">↵</kbd>{" "}
              {active.action.kind === "copy" && copied ? active.action.done : active.action.label}
            </span>
          )}
          {query !== "" && (
            <span>
              <kbd className="vc-key">esc</kbd> clear
            </span>
          )}
        </p>
        <p className="vc-visually-hidden" role="status">
          {copied && active?.action?.kind === "copy" ? active.action.done : ""}
        </p>
        <p className="vc-count" role="status">
          {shown.length === 0
            ? "No matches"
            : query === ""
              ? `${position} of ${shown.length}`
              : `${shown.length} ${shown.length === 1 ? "match" : "matches"}`}
        </p>
      </div>
    </section>
  );
}

export function ConsoleDirection({ data }: { data: PortfolioData }) {
  return (
    <div className={`vc ${mono.variable} ${sans.variable}`}>
      <a className="proto-skip" href="#vc-index">
        Skip to the index
      </a>
      <main className="vc-page">
        <Hero data={data} />
        <div id="vc-index" tabIndex={-1}>
          <Index data={data} />
        </div>
      </main>
      <footer className="vc-footer">
        <ul>
          {data.links.items.map((link) => (
            <li key={link.url}>
              <a href={link.url} target="_blank" rel="noopener noreferrer">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </footer>
    </div>
  );
}
