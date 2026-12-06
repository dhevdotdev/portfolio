import { CopyCommand } from "@/components/ui/copy-command";
import type { CSSVars } from "@/lib/css-vars";
import { resumePath, sshCommand, typeset } from "@/lib/format";
import type { Identity } from "@/lib/types";
import { HeroBackdrop } from "./hero-backdrop/hero-backdrop";
import { HeroClock } from "./hero-clock";
import "./hero.css";

/**
 * The first screen: the name on two lines with a block cursor, the tagline, a meta line with
 * the local time, the ssh command as the main action, then the resume and the address, and a
 * cue at the foot that the page goes on. The whole name is in the markup; typing it in is CSS
 * over that text, so it reads once and shows without script.
 */
export function Hero({ identity }: { identity: Identity }) {
  const [first, ...rest] = identity.name.split(" ");
  const last = rest.join(" ");
  const resume = resumePath(identity);
  // The first line takes one beat more than it has characters: the line break.
  const typing: CSSVars = {
    "--first-len": first.length,
    "--first-beats": first.length + 1,
    "--last-len": last.length,
  };

  return (
    <header className="hero-screen">
      <HeroBackdrop />
      <section className="hero wrap" id="top">
        <h1 className="hero-name" style={typing}>
          <span className="hero-line">
            <span className="hero-typed">{first}</span>
          </span>{" "}
          <span className="hero-line">
            <span className="hero-typed">{last}</span>
            <span className="hero-cursor" aria-hidden="true" />
          </span>
        </h1>

        <p className="hero-lead">{typeset(identity.tagline)}</p>

        <p className="hero-meta">
          <span>{identity.title}</span>
          <span className="hero-sep" aria-hidden="true"> / </span>
          <span>{identity.location}</span>
          <span className="hero-sep" aria-hidden="true"> / </span>
          <HeroClock />
        </p>

        <div className="hero-actions">
          <CopyCommand command={sshCommand(identity)} />
          <a className="hero-link" href={resume}>
            {resume.replace(/^\//, "")}
          </a>
          <a className="hero-link" href={`mailto:${identity.email}`}>
            {identity.email}
          </a>
        </div>
        <p className="hero-note">This site also runs in your terminal.</p>
      </section>

      <div className="wrap">
        <a className="hero-more" href="#about">
          <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          About
        </a>
      </div>
    </header>
  );
}
