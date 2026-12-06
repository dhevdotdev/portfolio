"use client";

import { useCopy } from "@/hooks/use-copy";
import "./copy-command.css";

function CopyIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="5" y="5" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M11 2.5H3.5a1 1 0 0 0-1 1V11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8.5l3 3 7-7" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A shell command to copy. The whole chip is the button, and its badge confirms the copy. */
export function CopyCommand({ command }: { command: string }) {
  const { copied, copy } = useCopy();
  return (
    <button type="button" className="chip" data-copied={copied || undefined} onClick={() => copy(command)}>
      <span className="chip-command">
        <span className="chip-dollar" aria-hidden="true">$ </span>
        {command}
      </span>
      <span className="chip-badge">
        {copied ? <CheckIcon /> : <CopyIcon />}
        {copied ? "copied" : "copy"}
      </span>
      {/* Empty until a copy happens, so a screen reader announces the result once. */}
      <span role="status" className="visually-hidden">
        {copied ? "Copied to the clipboard" : ""}
      </span>
    </button>
  );
}
