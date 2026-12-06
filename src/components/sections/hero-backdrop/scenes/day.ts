import { HOME_TIME_ZONE } from "@/lib/format";
import { rgba } from "../ink";
import { seeded } from "../noise";
import type { Scene } from "../runner";

/*
 * The day in Chennai as a strip chart. A line near the right marks now, the time the hero
 * prints; the last eighteen hours lie to its left and the next six to its right. The curve is
 * the sun's height, solid above the horizon and dashed under it, with stars over the hours
 * of night. The whole chart creeps left as the minutes pass; the stars and the ring that
 * leaves the sun each second are what show it is live.
 */

/** Chennai's latitude, in radians. */
const LATITUDE = (13.08 * Math.PI) / 180;
/** Where now sits across the hero, clear of the text on a wide screen. */
const NOW_AT = 0.74;
/** The hours the hero's width covers. */
const SPAN = 24;

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: HOME_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
const calendar = new Intl.DateTimeFormat("en-CA", { timeZone: HOME_TIME_ZONE });

/** The time in Chennai as hours since midnight, and the day of the year. */
function chennaiNow(): { hours: number; day: number } {
  const date = new Date();
  const [h, m, s] = clock.format(date).split(":").map(Number);
  const [year, month, dayOfMonth] = calendar.format(date).split("-").map(Number);
  const day = Math.round((Date.UTC(year, month - 1, dayOfMonth) - Date.UTC(year, 0, 0)) / 86_400_000);
  return { hours: h + m / 60 + s / 3600, day };
}

/** The sine of the sun's height above the horizon at an hour of the clock: positive by day. */
function sunHeight(hours: number, day: number): number {
  const declination = ((23.44 * Math.PI) / 180) * Math.sin((2 * Math.PI * (284 + day)) / 365);
  const angle = ((hours - 12) * 15 * Math.PI) / 180;
  return Math.sin(LATITUDE) * Math.sin(declination) + Math.cos(LATITUDE) * Math.cos(declination) * Math.cos(angle);
}

export function createDay(): Scene {
  const random = seeded(5);
  // Fixed to the hour they hang over, so they travel with the chart.
  const stars = Array.from({ length: 150 }, () => ({ hour: random() * 24, y: random(), size: random(), phase: random() * 6.28 }));

  return {
    still: 0,
    fps: 24,
    draw({ ctx, width, height, t, ink, font, clear }) {
      const { hours, day } = chennaiNow();
      const horizon = height * 0.6;
      const reach = height * 0.36;
      const nowX = Math.round(width * NOW_AT);
      /** Where an hour of the clock falls, counted from now: negative is the past. */
      const xAt = (fromNow: number) => nowX + (fromNow / SPAN) * width;
      const yAt = (fromNow: number) => horizon - sunHeight(hours + fromNow, day) * reach;
      const first = -NOW_AT * SPAN;
      const last = (1 - NOW_AT) * SPAN;

      for (const star of stars) {
        // The star's hour, as the nearest time to now that it comes round.
        const fromNow = ((((star.hour - hours - first) % 24) + 24) % 24) + first;
        if (fromNow > last || sunHeight(hours + fromNow, day) > -0.08) continue;
        const x = xAt(fromNow);
        const y = star.y * horizon * 0.94;
        const twinkle = 0.55 + 0.45 * Math.sin(t * (0.5 + star.size) + star.phase);
        ctx.fillStyle = rgba(ink.overlay1, (0.3 + 0.6 * star.size) * twinkle * (0.25 + 0.75 * clear(x, y)));
        const size = star.size > 0.78 ? 2 : 1;
        ctx.fillRect(Math.round(x), Math.round(y), size, size);
      }

      // The axis: a rule on the hour, every three hours, labelled as the career chart labels its years.
      const every = width < 560 ? 6 : 3;
      ctx.font = `12px ${font}`;
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left";
      const firstRule = Math.ceil((hours + first) / every) * every;
      for (let hour = firstRule; hour < hours + last; hour += every) {
        const x = Math.round(xAt(hour - hours));
        ctx.fillStyle = rgba(ink.surface0, 0.8);
        ctx.fillRect(x, 0, 1, height);
        if (Math.abs(x - nowX) < 44) continue;
        ctx.fillStyle = rgba(ink.surface1, 0.5 + 0.5 * clear(x + 16, height - 14));
        ctx.fillText(String(((hour % 24) + 24) % 24).padStart(2, "0"), x + 6, height - 14);
      }

      ctx.fillStyle = rgba(ink.surface1, 0.9);
      ctx.fillRect(0, Math.round(horizon), width, 1);

      // The sun's path, in runs that are all day or all night.
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = rgba(ink.surface1);
      const step = 0.1;
      let up = sunHeight(hours + first, day) > 0;
      ctx.setLineDash(up ? [] : [2, 7]);
      ctx.beginPath();
      ctx.moveTo(xAt(first), yAt(first));
      for (let fromNow = first + step; fromNow <= last + step; fromNow += step) {
        ctx.lineTo(xAt(fromNow), yAt(fromNow));
        const nowUp = sunHeight(hours + fromNow, day) > 0;
        if (nowUp === up) continue;
        ctx.stroke();
        up = nowUp;
        ctx.setLineDash(up ? [] : [2, 7]);
        ctx.beginPath();
        ctx.moveTo(xAt(fromNow), yAt(fromNow));
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Now: a line down the whole chart, thinning out where it passes the text.
      const line = ctx.createLinearGradient(0, 0, 0, height);
      for (let stop = 0; stop <= 24; stop += 1) {
        line.addColorStop(stop / 24, rgba(ink.peach, 0.1 + 0.65 * clear(nowX, (height * stop) / 24)));
      }
      ctx.fillStyle = line;
      ctx.fillRect(nowX, 0, 1, height);
      ctx.fillStyle = rgba(ink.peach, 0.3 + 0.7 * clear(nowX + 20, height - 14));
      ctx.fillText("now", nowX + 6, height - 14);

      // The sun, or where it is under the horizon, with a ring leaving it each second.
      const y = yAt(0);
      const away = clear(nowX, y);
      const beat = (Date.now() % 1000) / 1000;
      ctx.strokeStyle = rgba(ink.peach, (1 - beat) * 0.5 * away);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(nowX + 0.5, y, 6 + beat * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = rgba(ink.peach, 0.1 + 0.9 * away);
      ctx.beginPath();
      ctx.arc(nowX + 0.5, y, 5, 0, Math.PI * 2);
      ctx.fill();
    },
  };
}
