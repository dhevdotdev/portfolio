"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BACKDROPS, BACKDROP_PARAM, DEFAULT_BACKDROP } from "./backdrops";
import { BackdropPicker } from "./picker";
import { runBackdrop } from "./runner";
import "./hero-backdrop.css";

function backdropFromUrl(): string {
  const asked = new URLSearchParams(window.location.search).get(BACKDROP_PARAM);
  return BACKDROPS.some((backdrop) => backdrop.id === asked) ? (asked as string) : DEFAULT_BACKDROP;
}

/**
 * What moves behind the hero's text: a canvas that fills the first screen, drawn by one of the
 * scenes in backdrops.ts. It is decoration, so it is hidden from assistive technology, and the
 * hero is complete without it: before script runs there is only the page colour.
 */
export function HeroBackdrop() {
  // Null until the address has been read, so ?hero=day never flashes the default first.
  const [current, setCurrent] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const backdrop = BACKDROPS.find((option) => option.id === current);

  useLayoutEffect(() => {
    setCurrent(backdropFromUrl());
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas?.parentElement || !backdrop?.create) return;
    // The text block and the cue at the foot: everything on the first screen that is read.
    const texts = [...canvas.parentElement.querySelectorAll<HTMLElement>(".hero, .hero-more")];
    return runBackdrop(canvas, texts, backdrop.create());
  }, [backdrop]);

  const pick = useCallback((id: string) => {
    setCurrent(id);
    const url = new URL(window.location.href);
    url.searchParams.set(BACKDROP_PARAM, id);
    window.history.replaceState(null, "", url);
  }, []);

  return (
    <>
      {backdrop?.create && <canvas key={backdrop.id} ref={canvasRef} className="hero-backdrop" aria-hidden="true" />}
      {/* At the end of the document, so the bar is not the first thing a keyboard reaches. */}
      {current && createPortal(<BackdropPicker current={current} onPick={pick} />, document.body)}
    </>
  );
}
