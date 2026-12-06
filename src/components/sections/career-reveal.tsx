"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * The career figure. Its spans draw in order the first time the chart scrolls into view; with
 * reduced motion, or no script, they are simply there.
 */
export function CareerReveal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<"still" | "armed" | "played">("still");

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Already on screen when the page arrives: changing it now would be a jump, not a reveal.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.85) return;
    setState("armed");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setState("played");
        observer.disconnect();
      },
      { rootMargin: "0px 0px -20% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <figure className="career" ref={ref} data-state={state}>
      {children}
    </figure>
  );
}
