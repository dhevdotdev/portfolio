import { mix, rgba } from "../ink";
import type { Scene } from "../runner";

/*
 * The last year of Dhev's real GitHub contribution calendar, enlarged until a week of it
 * fills the hero, passing slowly like a strip of film. Each day is a square whose size is how
 * much was done that day. It starts on this week, with today at the edge, and travels back
 * through the year and forward again.
 */

/** Pixels a second at the middle of the journey. It eases to a stop at each end. */
const SPEED = 16;
/** How much of its cell a day fills at each of GitHub's five levels, from nothing to most. */
const SIZE = [0.035, 0.18, 0.36, 0.56, 0.78];

/** `levels` holds one digit per day, oldest first, ending today: 0 for nothing, up to 4. */
export function createCommits(levels: string): Scene {
  const days = [...levels].map(Number);
  // The calendar's rows are weekdays. The first day is taken as the top of a column, as GitHub does.
  const weeks = Math.ceil(days.length / 7);

  return {
    still: 0,
    fps: 30,
    draw({ ctx, width, height, t, ink, clearBox }) {
      // Wide screens read the year left to right, tall ones top to bottom, newest first.
      const across = width >= height * 0.9;
      const cell = (across ? height : width) / 7;
      const strip = weeks * cell;
      const travel = Math.max(0, strip - (across ? width : height));
      // There and back again, easing at both ends.
      const period = Math.max(1, (travel / SPEED) * Math.PI);
      const moved = travel * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / period));

      for (let i = 0; i < days.length; i += 1) {
        const level = Math.min(4, Math.max(0, days[i]));
        const week = Math.floor(i / 7);
        const day = i % 7;
        // The newest week sits at the right edge, or at the top, before anything moves.
        const along = across ? width - (weeks - week) * cell + moved : (weeks - 1 - week) * cell - moved;
        if (along > (across ? width : height) || along < -cell) continue;
        const size = Math.max(2, cell * SIZE[level]);
        const x = (across ? along : day * cell) + (cell - size) / 2;
        const y = (across ? day * cell : along) + (cell - size) / 2;
        const away = clearBox(x, y, size, size);

        // Busier days are brighter as well as larger, most of all where that cannot dim the text.
        const shade = mix(ink.surface0, ink.surface1, level / 3);
        ctx.fillStyle = rgba(level === 4 ? mix(shade, ink.overlay1, 0.3 * away) : shade);
        ctx.fillRect(x, y, size, size);
        if (i === days.length - 1 && away > 0) {
          const ring = Math.max(size, cell * 0.2) + 12;
          ctx.strokeStyle = rgba(ink.peach, 0.9 * away);
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + size / 2 - ring / 2, y + size / 2 - ring / 2, ring, ring);
        }
      }
    },
  };
}
