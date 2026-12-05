/**
 * Where the sun is over a place at an instant, and the shape of one day there.
 * Low-precision solar position from the Astronomical Almanac, good to about 0.01 degrees.
 */
const RAD = Math.PI / 180;
const DAY = 86_400_000;
const MINUTE = 60_000;

/** Altitude at which the sun's upper edge touches the horizon, refraction included. */
const HORIZON = -0.833;

/** The sun's altitude above the horizon in degrees, negative at night. */
export function sunAltitude(ms: number, lat: number, lon: number): number {
  // Days since the J2000 epoch (2000-01-01 12:00 UTC).
  const d = ms / DAY - 10957.5;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const lambda = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const lst = (((280.46061837 + 360.98564736629 * d + lon) % 360) + 360) % 360;
  const h = lst * RAD - ra;
  const sinAlt = Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(h);
  return Math.asin(sinAlt) / RAD;
}

export interface Daylight {
  /** Start of the local day, as a UTC timestamp. */
  start: number;
  /** Altitude every ten minutes from midnight to midnight: 145 values. */
  samples: number[];
  /** Minute of the local day the sun rises and sets, or null on a day it does neither. */
  sunrise: number | null;
  sunset: number | null;
}

/** One local day at a place whose clock is a fixed number of minutes ahead of UTC. */
export function daylight(ms: number, lat: number, lon: number, utcOffsetMinutes: number): Daylight {
  const offset = utcOffsetMinutes * MINUTE;
  const start = Math.floor((ms + offset) / DAY) * DAY - offset;
  const samples: number[] = [];
  for (let minute = 0; minute <= 1440; minute += 10) samples.push(sunAltitude(start + minute * MINUTE, lat, lon));

  let sunrise: number | null = null;
  let sunset: number | null = null;
  let before = sunAltitude(start, lat, lon);
  for (let minute = 1; minute <= 1440; minute++) {
    const after = sunAltitude(start + minute * MINUTE, lat, lon);
    if (before < HORIZON && after >= HORIZON) sunrise = minute;
    if (before >= HORIZON && after < HORIZON) sunset = minute;
    before = after;
  }
  return { start, samples, sunrise, sunset };
}
