"use client";

import { useEffect, useState } from "react";

/** The cue at the foot of the hero. It points to About only until the reader starts scrolling. */
export function HeroMore() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <a className="hero-more" href="#about" data-scrolled={scrolled || undefined}>
      <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      About
    </a>
  );
}
