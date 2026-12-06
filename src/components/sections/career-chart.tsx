import type { Career } from "@/lib/career";
import type { CSSVars } from "@/lib/css-vars";
import { CareerReveal } from "./career-reveal";
import "./career-chart.css";

/**
 * The history drawn the way a tracer draws a request: one span per degree, job and role on a
 * shared time axis, to scale, so a promotion is the point where one span hands over to the next.
 */
export function CareerChart({ career }: { career: Career }) {
  const axis: CSSVars = { "--year": `${career.year * 100}%` };
  return (
    <CareerReveal>
      <figcaption>{career.from} to now, to scale</figcaption>
      <div style={axis}>
        <p className="career-axis" aria-hidden="true">
          {career.ticks.map(({ year, at }) => {
            // A year that starts just before now would sit under the "now" label.
            if (at > 0.94) return null;
            const tick: CSSVars = { "--at": at };
            return (
              <span key={year} style={tick}>
                {year}
              </span>
            );
          })}
          <span className="career-now">now</span>
        </p>
        <ol role="list">
          {career.spans.map((span, i) => {
            const bar: CSSVars = {
              "--i": i,
              "--at": span.at,
              "--len": span.length,
              "--fade": `${span.fade * 100}%`,
            };
            return (
              <li
                key={span.key}
                style={bar}
                data-child={span.child || undefined}
                data-open={span.open || undefined}
                data-fade-start={span.fadeStart || undefined}
                data-fade-end={span.fadeEnd || undefined}
              >
                <span className="career-label">
                  <span>{span.name}</span>
                  <span>{span.when}</span>
                </span>
                <span className="career-track" aria-hidden="true">
                  <span className="career-bar" data-quiet />
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </CareerReveal>
  );
}
