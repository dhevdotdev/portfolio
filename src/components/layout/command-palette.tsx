"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useRepoFeed } from "@/components/repo-feed";
import { useCopy } from "@/hooks/use-copy";
import { dateRange, escapeRegExp, hostAndPath, resumePath, slug, sshCommand } from "@/lib/format";
import { SECTIONS } from "@/lib/sections";
import type { Experience, Identity, Links, Repo } from "@/lib/types";
import "./command-palette.css";

const OPEN_EVENT = "palette:open";

type Action =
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
  action: Action;
}

/** What search needs from data/*.json. */
export interface PaletteData {
  identity: Identity;
  experience: Experience;
  links: Links;
}

function buildCommands({ identity, experience, links }: PaletteData, repos: Repo[]): Command[] {
  const hay = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" ").toLowerCase();
  const ssh = sshCommand(identity);
  return [
    ...SECTIONS.map((section) => ({
      id: `go-${section.id}`,
      group: "Go to",
      title: section.label,
      hint: "section",
      haystack: hay(section.label, section.id),
      action: { kind: "jump" as const, to: section.id },
    })),
    ...experience.items.map((job) => ({
      id: `job-${slug(job.company)}`,
      group: "Work",
      title: job.company,
      hint: dateRange(job.start, job.end),
      haystack: hay(job.company, job.role, job.description, job.location),
      action: { kind: "jump" as const, to: `job-${slug(job.company)}` },
    })),
    ...repos.map((repo) => ({
      id: `repo-${slug(repo.name)}`,
      group: "Repositories",
      title: repo.name,
      hint: repo.language ?? "",
      haystack: hay(repo.name, repo.name.replace(/-/g, " "), repo.description, repo.language, ...repo.topics),
      action: { kind: "link" as const, href: repo.html_url, external: true },
    })),
    {
      id: "do-ssh",
      group: "Contact",
      title: "Copy the SSH command",
      hint: ssh,
      haystack: hay("copy ssh terminal command", ssh),
      action: { kind: "copy", text: ssh },
    },
    {
      id: "do-email",
      group: "Contact",
      title: "Email",
      hint: identity.email,
      haystack: hay("email mail contact", identity.email),
      action: { kind: "link", href: `mailto:${identity.email}`, external: false },
    },
    {
      id: "do-resume",
      group: "Contact",
      title: "Resume",
      hint: "PDF",
      haystack: "resume cv pdf",
      action: { kind: "link", href: resumePath(identity), external: false },
    },
    ...links.items.map((link) => ({
      id: `link-${slug(link.label)}`,
      group: link.personal ? "Off the clock" : "Contact",
      title: link.label,
      hint: hostAndPath(link.url),
      haystack: hay(link.label, link.url),
      action: { kind: "link" as const, href: link.url, external: true },
    })),
  ];
}

/** A query matches when each of its words starts a word somewhere in the command. */
function matches(command: Command, tokens: string[]): boolean {
  return tokens.every((token) => new RegExp(`(^|[^a-z0-9])${escapeRegExp(token)}`).test(command.haystack));
}

/** Opens search from anywhere. The key hint appears once the platform is known. */
export function PaletteTrigger() {
  const [shortcut, setShortcut] = useState<string | null>(null);
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    setShortcut(/Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘K" : "Ctrl K");
  }, []);
  return (
    <button
      type="button"
      className="palette-trigger"
      aria-haspopup="dialog"
      aria-label="Search"
      title="Search"
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
    >
      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      {shortcut && <kbd aria-hidden="true">{shortcut}</kbd>}
    </button>
  );
}

/**
 * Search over the sections, jobs, repositories and links: an extra way around the page, never
 * the only one. It opens on Cmd K or Ctrl K, or from a PaletteTrigger.
 */
export function CommandPalette({ data }: { data: PaletteData }) {
  const uid = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const { copied, copy } = useCopy(1200);
  const { repos } = useRepoFeed();

  const commands = useMemo(() => buildCommands(data, repos), [data, repos]);
  const tokens = useMemo(() => query.toLowerCase().split(/\s+/).filter(Boolean), [query]);
  const shown = useMemo(
    () => (tokens.length === 0 ? commands : commands.filter((command) => matches(command, tokens))),
    [commands, tokens],
  );
  const active = shown.find((command) => command.id === activeId) ?? shown[0];
  const groups = useMemo(() => {
    const byGroup = new Map<string, Command[]>();
    for (const command of shown) byGroup.set(command.group, [...(byGroup.get(command.group) ?? []), command]);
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
    // Only a chord opens search: a bare key would fire for anyone dictating text.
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
    const { action } = command;
    if (action.kind === "copy") {
      // The dialog stays open just long enough to confirm the copy.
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
    const at = shown.findIndex((command) => command.id === active?.id);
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
      className="palette"
      aria-label="Search this site"
      onClick={(e) => {
        // A click on the backdrop lands on the dialog element itself.
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <div className="palette-panel">
        <input
          ref={inputRef}
          className="palette-input"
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
        <div className="palette-list" id={`${uid}-list`} role="listbox" aria-label="Results">
          {groups.map(([name, items]) => (
            <div key={name} role="group" aria-label={name}>
              <p className="palette-group" aria-hidden="true">
                {name}
              </p>
              {items.map((command) => (
                <div
                  key={command.id}
                  id={`${uid}-${command.id}`}
                  className="palette-row"
                  role="option"
                  aria-selected={command.id === active?.id}
                  onPointerMove={() => setActiveId(command.id)}
                  onClick={() => run(command)}
                >
                  <span className="palette-title">{command.title}</span>
                  <span className="palette-hint">
                    {command.action.kind === "copy" && copied ? "copied" : command.hint}
                  </span>
                </div>
              ))}
            </div>
          ))}
          {shown.length === 0 && (
            <p className="palette-empty">
              Nothing matches <q>{query}</q>. Try a company, a language or a repository name.
            </p>
          )}
        </div>
        <p className="visually-hidden" role="status">
          {copied ? "Copied to the clipboard" : ""}
        </p>
      </div>
    </dialog>
  );
}
