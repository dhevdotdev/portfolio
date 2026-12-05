"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PortfolioData } from "./shared";
import { VARIANTS } from "./variants";
import "./proto.css";
import "./picker.css";

function variantFromUrl(): number {
  const requested = new URLSearchParams(window.location.search).get("v") ?? "";
  const n = /^[1-9]\d*$/.test(requested) ? Number(requested) : 1;
  return n >= 1 && n <= VARIANTS.length ? n - 1 : 0;
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable;
}

/**
 * Renders one direction at a time, full size, behind the design-variants picker.
 * The number keys and the arrow keys switch, R replays, and ?v= keeps the choice across reloads.
 */
export function Harness({ data }: { data: PortfolioData }) {
  // Null until the URL has been read, so a reload on ?v=2 never flashes direction 1.
  const [current, setCurrent] = useState<number | null>(null);
  const [nonce, setNonce] = useState(0);
  const [ready, setReady] = useState(false);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const highlightRef = useRef<HTMLSpanElement>(null);

  const select = useCallback((index: number) => {
    if (index < 0 || index >= VARIANTS.length) return;
    setCurrent(index);
    setNonce((n) => n + 1);
    const url = new URL(window.location.href);
    url.searchParams.set("v", String(index + 1));
    url.hash = "";
    window.history.replaceState(null, "", url);
    window.scrollTo(0, 0);
  }, []);

  useLayoutEffect(() => {
    setCurrent(variantFromUrl());
  }, []);

  const moveHighlight = useCallback(() => {
    const el = current === null ? null : itemRefs.current[current];
    const highlight = highlightRef.current;
    if (!el || !highlight) return;
    highlight.style.width = `${el.offsetWidth}px`;
    highlight.style.transform = `translateX(${el.offsetLeft}px)`;
  }, [current]);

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
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey || current === null) return;
      const num = Number.parseInt(e.key, 10);
      if (num >= 1 && num <= VARIANTS.length) select(num - 1);
      else if (e.key === "ArrowRight") select((current + 1) % VARIANTS.length);
      else if (e.key === "ArrowLeft") select((current - 1 + VARIANTS.length) % VARIANTS.length);
      else if (e.key === "r" || e.key === "R") setNonce((n) => n + 1);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [current, select]);

  const Variant = current === null ? null : VARIANTS[current].Component;

  return (
    <div data-proto="">
      {Variant && <Variant key={`${current}:${nonce}`} data={data} />}

      <nav className="proto-picker" aria-label="Prototype variants" data-ready={ready ? "" : undefined}>
        <span className="proto-picker-highlight" aria-hidden="true" ref={highlightRef} />
        {VARIANTS.map((variant, i) => (
          <button
            key={variant.slug}
            type="button"
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            className="proto-picker-item"
            data-active={i === current ? "" : undefined}
            aria-current={i === current ? "true" : undefined}
            onClick={() => select(i)}
          >
            {variant.name}
          </button>
        ))}
        <span className="proto-picker-divider" aria-hidden="true" />
        <button
          type="button"
          className="proto-picker-item proto-picker-replay"
          aria-label="Replay animation (R)"
          onClick={() => setNonce((n) => n + 1)}
        >
          ↻
        </button>
      </nav>
    </div>
  );
}
