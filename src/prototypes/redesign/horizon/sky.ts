/**
 * The sky over Chennai at a given instant, as the numbers the page needs to draw it.
 *
 * skyAt is deliberately self-contained (no imports, no outer references): the page also inlines
 * its source into the server HTML so the right palette is set before first paint.
 */
export interface SkyState {
  /** Sun altitude above the horizon, degrees. Negative after sunset. */
  sunAlt: number;
  /** Sun azimuth, degrees clockwise from north. */
  sunAz: number;
  /** Local sidereal time, degrees. */
  lst: number;
  /** Faintest star magnitude worth drawing; below -1 means none. */
  limitMag: number;
  /** "light" while the sun is up, "dark" otherwise. */
  theme: "light" | "dark";
  /** CSS custom properties for the sky gradient and the sea. */
  vars: { [name: string]: string };
}

export function skyAt(ms: number): SkyState {
  var LAT = 13.0827;
  var LON = 80.2707;
  var RAD = Math.PI / 180;

  // Low-precision solar position (Astronomical Almanac), good to about 0.01 degrees.
  var d = ms / 86400000 - 10957.5;
  var g = (357.529 + 0.98560028 * d) * RAD;
  var q = 280.459 + 0.98564736 * d;
  var lambda = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  var eps = (23.439 - 0.00000036 * d) * RAD;
  var ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  var dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  var lst = (((280.46061837 + 360.98564736629 * d + LON) % 360) + 360) % 360;
  var h = lst * RAD - ra;
  var lat = LAT * RAD;
  var sinAlt = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h);
  var sunAlt = Math.asin(sinAlt) / RAD;
  var sunAz =
    (Math.atan2(
      -Math.sin(h) * Math.cos(dec),
      Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.cos(h) * Math.sin(lat),
    ) /
      RAD +
      360) %
    360;

  // The page looks east, over the Bay of Bengal. Before noon the sun is on that side.
  var morning = sunAz < 180;

  // Keyframes by sun altitude: sky top / mid / low / horizon, then sea top / bottom.
  // Text can sit on top, mid and low, so those keep contrast with the ink; the horizon stop is free to glow.
  function frame(alt: number, colours: string) {
    return { alt: alt, colours: colours.split(" ") };
  }
  var NIGHT = frame(-18, "05081a 0a1030 111a44 1a2658 0a1130 04060f");
  var DAY = frame(16, "7db8ee a9d2f3 cfe6f7 e9f4fb 5c9bd1 2e6aa6");
  // The sun clears the horizon at about -0.5 degrees once refraction is counted. Below that the
  // sky is dark and the ink light; above it the reverse. The two lists never blend into each
  // other, so the page steps from one to the other and no minute has ink on a mid-grey sky.
  var up = sunAlt >= -0.5;
  var frames = morning
    ? up
      ? [frame(-0.5, "8fb8e6 b9d0ea f0cdb0 ffd27a d99a5e 56789f"), frame(6, "86b8ea aed2f2 dbe6ee ffe9b8 8fb0cf 3f709f"), DAY]
      : [
          NIGHT,
          frame(-10, "080d26 10193f 1f2460 5a3f7e 1b1c44 060918"),
          frame(-5, "0d1433 1a2456 3b2c6e d9683a 4a2c46 0b0e24"),
          frame(-0.5, "121a40 252c66 4a3170 ff9a4d 7a4038 10132c"),
        ]
    : up
      ? [frame(-0.5, "8db2e0 b4c6e6 e2c2cf c2b6d6 8f98c2 4a5e94"), frame(6, "86b6e8 aecff0 dbdfee e6d9e6 7fa3cc 3c6a9c"), DAY]
      : [
          NIGHT,
          frame(-10, "080d26 0f183c 1a2258 33346e 141a40 060918"),
          frame(-5, "0c1331 182250 2c2a64 8a5a86 2e2a52 0a0d22"),
          frame(-0.5, "111a3e 222b62 3c3270 b9799a 4c3a62 0e1230"),
        ];

  var lo = frames[0];
  var hi = frames[frames.length - 1];
  var t = 0;
  if (sunAlt <= lo.alt) {
    hi = lo;
  } else if (sunAlt >= hi.alt) {
    lo = hi;
  } else {
    for (var i = 0; i < frames.length - 1; i++) {
      if (sunAlt >= frames[i].alt && sunAlt < frames[i + 1].alt) {
        lo = frames[i];
        hi = frames[i + 1];
        t = (sunAlt - lo.alt) / (hi.alt - lo.alt);
        break;
      }
    }
  }

  // Mix two sRGB hex colours in OKLab, so twilight passes through clean purples instead of grey.
  function toLab(hex: string): number[] {
    var c = [0, 2, 4].map(function (o) {
      var v = parseInt(hex.slice(o, o + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    var l = Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]);
    var m = Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]);
    var s = Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  }
  function toHex(lab: number[]): string {
    var l = Math.pow(lab[0] + 0.3963377774 * lab[1] + 0.2158037573 * lab[2], 3);
    var m = Math.pow(lab[0] - 0.1055613458 * lab[1] - 0.0638541728 * lab[2], 3);
    var s = Math.pow(lab[0] - 0.0894841775 * lab[1] - 1.291485548 * lab[2], 3);
    var rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    return (
      "#" +
      rgb
        .map(function (v) {
          var u = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
          var n = Math.max(0, Math.min(255, Math.round(u * 255)));
          return (n < 16 ? "0" : "") + n.toString(16);
        })
        .join("")
    );
  }
  function mix(a: string, b: string): string {
    if (t === 0 || a === b) return "#" + a;
    var x = toLab(a);
    var y = toLab(b);
    return toHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
  }

  var names = ["--sky-top", "--sky-mid", "--sky-low", "--sky-horizon", "--sea-top", "--sea-bottom"];
  var vars: { [name: string]: string } = {};
  for (var n = 0; n < names.length; n++) {
    vars[names[n]] = mix(lo.colours[n], hi.colours[n]);
  }

  // Stars come out as the sky darkens: the brightest at civil dusk, all of them by full night.
  var limitMag = sunAlt >= -3 ? -9 : sunAlt <= -16 ? 5 : -1.6 + ((-3 - sunAlt) / 13) * 6.6;

  return {
    sunAlt: sunAlt,
    sunAz: sunAz,
    lst: lst,
    limitMag: limitMag,
    theme: up ? "light" : "dark",
    vars: vars,
  };
}

/** Writes a sky state onto the direction's root element. Self-contained for the same reason as skyAt. */
export function applySky(root: HTMLElement, sky: SkyState): void {
  for (var name in sky.vars) root.style.setProperty(name, sky.vars[name]);
  root.setAttribute("data-theme", sky.theme);
}

const RAD = Math.PI / 180;

/**
 * Altitude and azimuth (degrees, azimuth clockwise from north) of a catalogue position.
 * Catalogue positions are J2000 and are not precessed to today, which moves a star by under
 * half a degree: a few pixels on screen.
 */
export function altAz(raDeg: number, decDeg: number, lstDeg: number, latDeg: number) {
  const h = (lstDeg - raDeg) * RAD;
  const dec = decDeg * RAD;
  const lat = latDeg * RAD;
  const sinAlt = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h);
  const az = Math.atan2(
    -Math.sin(h) * Math.cos(dec),
    Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.cos(h) * Math.sin(lat),
  );
  return { alt: Math.asin(sinAlt) / RAD, az: ((az / RAD) + 360) % 360 };
}
