"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BACKDROPS } from "./backdrops";
import "./picker.css";

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable;
}

/**
 * Temporary: the bar for flipping between hero backdrops while Dhev chooses one. The number
 * keys and the arrow keys switch, and ?hero= keeps the choice across reloads. Delete this file
 * and picker.css once a backdrop is chosen.
 */
export function BackdropPicker({ current, onPick }: { current: string; onPick: (id: string) => void }) {
  const [ready, setReady] = useState(false);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const highlightRef = useRef<HTMLSpanElement>(null);
  const at = BACKDROPS.findIndex((backdrop) => backdrop.id === current);

  const moveHighlight = useCallback(() => {
    const el = itemRefs.current[at];
    const highlight = highlightRef.current;
    if (!el || !highlight) return;
    highlight.style.width = `${el.offsetWidth}px`;
    highlight.style.transform = `translateX(${el.offsetLeft}px)`;
  }, [at]);

  useLayoutEffect(() => {
    moveHighlight();
    window.addEventListener("resize", moveHighlight);
    return () => window.removeEventListener("resize", moveHighlight);
  }, [moveHighlight]);

  useEffect(() => {
    // The highlight slides only after its first position has painted.
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setReady(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey || at < 0) return;
      const count = BACKDROPS.length;
      const number = Number.parseInt(e.key, 10);
      if (number >= 1 && number <= count) onPick(BACKDROPS[number - 1].id);
      else if (e.key === "ArrowRight") onPick(BACKDROPS[(at + 1) % count].id);
      else if (e.key === "ArrowLeft") onPick(BACKDROPS[(at - 1 + count) % count].id);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [at, onPick]);

  return (
    <nav className="proto-picker" aria-label="Hero backdrop options" data-ready={ready ? "" : undefined}>
      <span className="proto-picker-highlight" aria-hidden="true" ref={highlightRef} />
      {BACKDROPS.map((backdrop, i) => (
        <button
          key={backdrop.id}
          type="button"
          ref={(el) => {
            itemRefs.current[i] = el;
          }}
          className="proto-picker-item"
          title={backdrop.idea}
          data-active={i === at ? "" : undefined}
          aria-current={i === at ? "true" : undefined}
          onClick={() => onPick(backdrop.id)}
        >
          {backdrop.name}
        </button>
      ))}
    </nav>
  );
}
