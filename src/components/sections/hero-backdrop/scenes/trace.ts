import { rgba, type RGB } from "../ink";
import { seeded } from "../noise";
import type { Frame, Scene } from "../runner";

/*
 * A tracer left running. The time axis moves on to the left, and the right edge is now, as it
 * is in the career chart. A span that has not ended yet reaches that edge and keeps growing,
 * in the chart's colours for something still open; once it ends it goes grey and drifts away.
 */

/** How fast time moves across the screen, in pixels a second. */
const SPEED = 14;
const PITCH = 22;
const BAR = 8;
/** The spacing of the vertical rules, the chart's year lines. */
const RULE = 176;
/** How far a finished span travels while it fades from its open colour to grey. */
const CLOSING = 90;
/** How much of an open span is coloured, back from the end that is still being written. */
const TIP = 220;
/** The share of traces drawn in colour while they are open. The rest stay grey throughout. */
const LIVE = 0.34;

interface Span {
  lane: number;
  start: number;
  end: number;
  root: boolean;
  /** Part of a trace that shows its open colour. */
  live: boolean;
}

/** One trace after another on a few neighbouring lanes: a root span with its children under it. */
interface Band {
  top: number;
  lanes: number;
  /** Where the next trace starts, in pixels along the time axis. */
  next: number;
  spans: Span[];
}

export function createTrace(): Scene {
  const random = seeded(11);
  let bands: Band[] = [];
  let laidOutFor = 0;

  function layOut(height: number) {
    bands = [];
    for (let lane = 1; lane * PITCH < height; ) {
      const lanes = 3 + Math.floor(random() * 3);
      bands.push({ top: lane, lanes, next: -random() * 500, spans: [] });
      lane += lanes + 1;
    }
  }

  function grow(band: Band, until: number) {
    while (band.next < until) {
      const start = band.next;
      const end = start + 200 + random() * 560;
      const live = random() < LIVE;
      band.spans.push({ lane: band.top, start, end, root: true, live });
      let at = start + 10 + random() * 36;
      for (let i = 1; i < band.lanes && end - at > 36; i += 1) {
        const length = Math.max(20, (end - at) * (0.25 + random() * 0.5));
        band.spans.push({ lane: band.top + i, start: at, end: at + length, root: false, live });
        // The next child starts while this one runs, or just after it.
        at += length * (0.3 + random() * 0.8);
      }
      band.next = end + 60 + random() * 300;
    }
  }

  /** The newest stretch of a bar in an accent colour, thinning out wherever it comes near the text. */
  function accentTip({ ctx, clear }: Frame, x0: number, x1: number, y: number, color: RGB, strength: number) {
    const from = Math.max(x0, x1 - TIP);
    const fill = ctx.createLinearGradient(from, 0, x1, 0);
    for (let stop = 0; stop <= 6; stop += 1) {
      const x = from + ((x1 - from) * stop) / 6;
      const along = (x - (x1 - TIP)) / TIP;
      fill.addColorStop(stop / 6, rgba(color, strength * along * along * clear(x, y + BAR / 2)));
    }
    ctx.fillStyle = fill;
    ctx.fillRect(from, y, x1 - from, BAR);
  }

  return {
    still: 48,
    fps: 30,
    draw(frame) {
      const { ctx, width, height, t, ink } = frame;
      if (height !== laidOutFor) {
        layOut(height);
        laidOutFor = height;
      }
      const left = t * SPEED;
      const right = left + width;

      ctx.fillStyle = rgba(ink.surface0, 0.6);
      for (let rule = Math.ceil(left / RULE) * RULE; rule < right; rule += RULE) {
        ctx.fillRect(Math.round(rule - left), 0, 1, height);
      }

      for (const band of bands) {
        grow(band, right + 80);
        band.spans = band.spans.filter((span) => span.end > left - 20);
        for (const span of band.spans) {
          const x0 = Math.max(0, span.start - left);
          const x1 = Math.min(width, span.end - left);
          if (x1 <= x0) continue;
          const y = span.lane * PITCH;
          ctx.fillStyle = rgba(span.root ? ink.surface1 : ink.surface0, span.root ? 0.85 : 1);
          ctx.fillRect(x0, y, x1 - x0, BAR);
          // 1 while the span is still open at the right edge, falling to 0 as its end moves in.
          const open = 1 - Math.min(1, Math.max(0, (right - span.end) / CLOSING));
          if (span.live && open > 0) accentTip(frame, x0, x1, y, span.root ? ink.peach : ink.green, open * 0.95);
        }
      }
    },
  };
}
