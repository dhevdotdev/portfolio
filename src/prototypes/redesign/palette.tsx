"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  dateRange,
  escapeRegExp,
  hostAndPath,
  resumePath,
  slug,
  useCopy,
  type PortfolioData,
  type Repo,
} from "./shared";
import "./palette.css";

const OPEN_EVENT = "v:palette";

type Run =
  | { kind: "jump"; to: string }
  | { kind: "link"; href: string; external: boolean }
  | { kind: "copy"; text: string };

interface Command {
  id: string;
  group: string;
  title: string;
  hint: string;
  /** Lower-cased text the search runs over. */
  haystack: string;
  run: Run;
}

export interface PaletteSection {
  id: string;
  label: string;
}

function buildCommands(data: PortfolioData, repos: Repo[], sections: readonly PaletteSection[]): Command[] {
  const { identity, experience, links } = data;
  const hay = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" ").toLowerCase();
  const ssh = `ssh ssh.${identity.domain}`;
  return [
    ...sections.map((s) => ({
      id: `go-${s.id}`,
      group: "Go to",
      title: s.label,
      hint: "section",
      haystack: hay(s.label, s.id),
      run: { kind: "jump" as const, to: s.id },
    })),
    ...experience.items.map((job) => ({
      id: `job-${slug(job.company)}`,
      group: "Work",
      title: job.company,
      hint: dateRange(job.start, job.end),
      haystack: hay(job.company, job.role, job.description, job.location),
      run: { kind: "jump" as const, to: `job-${slug(job.company)}` },
    })),
    ...repos.map((repo) => ({
      id: `repo-${slug(repo.name)}`,
      group: "Repositories",
      title: repo.name,
      hint: repo.language ?? "",
      haystack: hay(repo.name, repo.name.replace(/-/g, " "), repo.description, repo.language, ...repo.topics),
      run: { kind: "link" as const, href: repo.html_url, external: true },
    })),
    {
      id: "do-ssh",
      group: "Contact",
      title: "Copy the SSH command",
      hint: ssh,
      haystack: hay("copy ssh terminal command", ssh),
      run: { kind: "copy", text: ssh },
    },
    {
      id: "do-email",
      group: "Contact",
      title: "Email",
      hint: identity.email,
      haystack: hay("email mail contact", identity.email),
      run: { kind: "link", href: `mailto:${identity.email}`, external: false },
    },
    {
      id: "do-resume",
      group: "Contact",
      title: "Resume",
      hint: "PDF",
      haystack: "resume cv pdf",
      run: { kind: "link", href: resumePath(identity), external: false },
    },
    ...links.items.map((link) => ({
      id: `link-${slug(link.label)}`,
      group: link.personal ? "Off the clock" : "Contact",
      title: link.label,
      hint: hostAndPath(link.url),
      haystack: hay(link.label, link.url),
      run: { kind: "link" as const, href: link.url, external: true },
    })),
  ];
}

/** A query matches when each of its words starts a word somewhere in the command. */
function matches(command: Command, tokens: string[]): boolean {
  return tokens.every((t) => new RegExp(`(^|[^a-z0-9])${escapeRegExp(t)}`).test(command.haystack));
}

/** Opens the palette from anywhere. The key hint appears once the platform is known. */
export function PaletteTrigger({ className = "" }: { className?: string }) {
  const [shortcut, setShortcut] = useState<string | null>(null);
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    setShortcut(/Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘K" : "Ctrl K");
  }, []);
  return (
    <button
      type="button"
      className={`pal-trigger ${className}`}
      aria-haspopup="dialog"
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
    >
      Search
      {shortcut && <kbd>{shortcut}</kbd>}
    </button>
  );
}

/**
 * The command palette: an extra way around the page, never the only one.
 * It opens on Cmd K or Ctrl K, or from a PaletteTrigger.
 */
export function Palette({
  data,
  repos,
  sections,
}: {
  data: PortfolioData;
  repos: Repo[];
  sections: readonly PaletteSection[];
}) {
  const uid = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const { copied, copy } = useCopy(1200);

  const commands = useMemo(() => buildCommands(data, repos, sections), [data, repos, sections]);
  const tokens = useMemo(() => query.toLowerCase().split(/\s+/).filter(Boolean), [query]);
  const shown = useMemo(
    () => (tokens.length === 0 ? commands : commands.filter((c) => matches(c, tokens))),
    [commands, tokens],
  );
  const active = shown.find((c) => c.id === activeId) ?? shown[0];
  const groups = useMemo(() => {
    const byGroup = new Map<string, Command[]>();
    for (const c of shown) byGroup.set(c.group, [...(byGroup.get(c.group) ?? []), c]);
    return [...byGroup.entries()];
  }, [shown]);

  useEffect(() => {
    function open() {
      const dialog = dialogRef.current;
      if (!dialog || dialog.open) return;
      setQuery("");
      setActiveId(null);
      dialog.showModal();
      inputRef.current?.focus();
    }
    // Only a chord opens the palette: a bare key would fire for anyone dictating text.
    function onKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      e.preventDefault();
      if (dialogRef.current?.open) dialogRef.current.close();
      else open();
    }
    window.addEventListener(OPEN_EVENT, open);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener(OPEN_EVENT, open);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (active) document.getElementById(`${uid}-${active.id}`)?.scrollIntoView({ block: "nearest" });
  }, [active, uid]);

  function run(command: Command | undefined) {
    if (!command) return;
    const { run: action } = command;
    if (action.kind === "copy") {
      // The palette stays open just long enough to confirm the copy.
      void copy(action.text);
      setTimeout(() => dialogRef.current?.close(), 700);
      return;
    }
    dialogRef.current?.close();
    if (action.kind === "jump") {
      const target = document.getElementById(action.to);
      target?.scrollIntoView({ block: "start" });
      target?.focus({ preventScroll: true });
      window.history.replaceState(null, "", `#${action.to}`);
    } else if (action.external) window.open(action.href, "_blank", "noopener,noreferrer");
    else window.location.href = action.href;
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    const at = shown.findIndex((c) => c.id === active?.id);
    const move = (to: number) => {
      e.preventDefault();
      const next = shown[Math.max(0, Math.min(shown.length - 1, to))];
      if (next) setActiveId(next.id);
    };
    if (e.key === "ArrowDown") move(at + 1);
    else if (e.key === "ArrowUp") move(at - 1);
    else if (e.key === "Home") move(0);
    else if (e.key === "End") move(shown.length - 1);
    else if (e.key === "Enter") {
      e.preventDefault();
      run(active);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="pal"
      aria-label="Search this site"
      onClick={(e) => {
        // A click on the backdrop lands on the dialog element itself.
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <div className="pal-panel">
        <input
          ref={inputRef}
          className="pal-input"
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={`${uid}-list`}
          aria-activedescendant={active ? `${uid}-${active.id}` : undefined}
          aria-autocomplete="list"
          aria-label="Search this site"
          placeholder="Search sections, work and repositories"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveId(null);
          }}
          onKeyDown={onKeyDown}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="go"
        />
        <div className="pal-list" id={`${uid}-list`} role="listbox" aria-label="Results">
          {groups.map(([name, items]) => (
            <div key={name} role="group" aria-label={name}>
              <p className="pal-group" aria-hidden="true">
                {name}
              </p>
              {items.map((c) => (
                <div
                  key={c.id}
                  id={`${uid}-${c.id}`}
                  className="pal-row"
                  role="option"
                  aria-selected={c.id === active?.id}
                  onPointerMove={() => setActiveId(c.id)}
                  onClick={() => run(c)}
                >
                  <span className="pal-title">{c.title}</span>
                  <span className="pal-hint">
                    {c.run.kind === "copy" && copied ? "copied" : c.hint}
                  </span>
                </div>
              ))}
            </div>
          ))}
          {shown.length === 0 && (
            <p className="pal-empty">
              Nothing matches <q>{query}</q>. Try a company, a language or a repository name.
            </p>
          )}
        </div>
        <p className="pal-status" role="status">
          {copied ? "Copied to the clipboard" : ""}
        </p>
      </div>
    </dialog>
  );
}
