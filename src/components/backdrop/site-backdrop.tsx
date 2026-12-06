"use client";

import { useEffect, useRef } from "react";
import { runBackdrop } from "./runner";
import { createGlyphs } from "./scenes/glyphs";
import "./site-backdrop.css";

const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

/**
 * Weather behind the whole page: a slow field of monospace glyphs on a canvas fixed to the
 * viewport. It fills the empty space and keeps clear of everything that is read, so the content
 * scrolls over it like a page over a desk, and scrolling stirs it. It is decoration, hidden from
 * assistive technology, and the page is complete without it.
 */
export function SiteBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return runBackdrop(
      canvas,
      {
        hero: all(".hero, .hero-more"),
        page: all(".main > section > *"),
        pinned: all(".rail"),
        heroScreen: document.querySelector<HTMLElement>(".hero-screen"),
      },
      createGlyphs(),
    );
  }, []);

  return <canvas ref={canvasRef} className="site-backdrop" aria-hidden="true" />;
}
