export type RGB = readonly [number, number, number];

/** The palette tokens a backdrop draws with, read from the page so there is one source for them. */
export interface Ink {
  base: RGB;
  mantle: RGB;
  surface0: RGB;
  surface1: RGB;
  overlay1: RGB;
  peach: RGB;
  green: RGB;
}

function parseHex(hex: string, fallback: RGB): RGB {
  const found = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  return found ? [parseInt(found[1], 16), parseInt(found[2], 16), parseInt(found[3], 16)] : fallback;
}

export function readInk(el: Element): Ink {
  const style = getComputedStyle(el);
  const token = (name: string, fallback: RGB) => parseHex(style.getPropertyValue(name), fallback);
  return {
    base: token("--base", [30, 30, 46]),
    mantle: token("--mantle", [24, 24, 37]),
    surface0: token("--surface0", [49, 50, 68]),
    surface1: token("--surface1", [69, 71, 90]),
    overlay1: token("--overlay1", [127, 132, 156]),
    peach: token("--peach", [250, 179, 135]),
    green: token("--green", [166, 227, 161]),
  };
}

export function rgba(color: RGB, alpha = 1): string {
  return `rgb(${color[0]} ${color[1]} ${color[2]} / ${alpha})`;
}

export function mix(from: RGB, to: RGB, amount: number): RGB {
  const at = Math.max(0, Math.min(1, amount));
  return [from[0] + (to[0] - from[0]) * at, from[1] + (to[1] - from[1]) * at, from[2] + (to[2] - from[2]) * at];
}
