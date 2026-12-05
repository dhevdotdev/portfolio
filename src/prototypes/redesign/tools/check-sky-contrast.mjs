// Checks that Horizon's text stays readable at every minute of the day, on four days of the year.
// Text can sit anywhere between the top of the sky and the "low" stop (the band below it is
// repainted over the text), so every colour along that part of the gradient is tested against
// both inks. Exits non-zero when any pairing falls under 4.5:1.
// Run: node src/prototypes/redesign/tools/check-sky-contrast.mjs
import { skyAt } from "../horizon/sky.ts";

// The inks from horizon.css, as OKLCH [lightness, chroma, hue].
const INKS = {
  dark: { ink: [0.97, 0.012, 275], "ink-2": [0.86, 0.035, 275] },
  light: { ink: [0.2, 0.05, 262], "ink-2": [0.31, 0.06, 262] },
};
const MINIMUM = 4.5;

function oklchToLab([l, c, h]) {
  return [l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
}

function labToLinear([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.max(0, Math.min(1, v)));
}

function hexToLinear(hex) {
  return [1, 3, 5].map((o) => {
    const v = Number.parseInt(hex.slice(o, o + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
}

function linearToLab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Luminances along the gradient the browser draws in OKLab between two stops. */
function along(fromHex, toHex, steps = 6) {
  const a = linearToLab(hexToLinear(fromHex));
  const b = linearToLab(hexToLinear(toHex));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return luminance(labToLinear(a.map((v, k) => v + (b[k] - v) * t)));
  });
}

const days = ["2026-03-20", "2026-06-21", "2026-09-23", "2026-12-21"];
let worst = { ratio: Infinity };
let failures = 0;
let flips = 0;

for (const day of days) {
  let previousTheme = null;
  // Every 20 seconds, so the minutes around sunrise and sunset are sampled finely.
  for (let s = 0; s < 86400; s += 20) {
    const ms = Date.parse(`${day}T00:00:00Z`) + s * 1000;
    const sky = skyAt(ms);
    if (previousTheme && previousTheme !== sky.theme) flips++;
    previousTheme = sky.theme;

    const backgrounds = [
      ...along(sky.vars["--sky-top"], sky.vars["--sky-mid"]),
      ...along(sky.vars["--sky-mid"], sky.vars["--sky-low"]),
    ];
    for (const [name, oklch] of Object.entries(INKS[sky.theme])) {
      const ink = luminance(labToLinear(oklchToLab(oklch)));
      for (const bg of backgrounds) {
        const ratio = contrast(ink, bg);
        if (ratio < worst.ratio) {
          worst = { ratio, name, theme: sky.theme, at: new Date(ms).toISOString(), sunAlt: sky.sunAlt.toFixed(2) };
        }
        if (ratio < MINIMUM) failures++;
      }
    }
  }
}

console.log(`Lowest contrast: ${worst.ratio.toFixed(2)}:1 (${worst.name}, ${worst.theme} theme, ${worst.at}, sun at ${worst.sunAlt} deg)`);
console.log(`Theme changes over ${days.length} days: ${flips} (two per day expected)`);
if (failures > 0) {
  console.error(`${failures} samples under ${MINIMUM}:1`);
  process.exit(1);
}
console.log(`Every sample is at least ${MINIMUM}:1.`);
