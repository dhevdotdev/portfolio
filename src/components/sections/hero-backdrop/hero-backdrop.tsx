"use client";

import { useEffect, useRef } from "react";
import { runBackdrop } from "./runner";
import { createGlyphs } from "./scenes/glyphs";
import "./hero-backdrop.css";

/**
 * What moves behind the hero's text: a slow field of monospace glyphs on a canvas that fills the
 * first screen. It is decoration, so it is hidden from assistive technology, and the hero is
 * complete without it: before script runs there is only the page colour.
 */
export function HeroBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas?.parentElement) return;
    // The text block and the cue at the foot: everything on the first screen that is read.
    const texts = [...canvas.parentElement.querySelectorAll<HTMLElement>(".hero, .hero-more")];
    return runBackdrop(canvas, texts, createGlyphs());
  }, []);

  return <canvas ref={canvasRef} className="hero-backdrop" aria-hidden="true" />;
}
