/** A repeatable random number generator, so a backdrop composes the same way on every visit. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

function lattice(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const fade = (v: number) => v * v * (3 - 2 * v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Smooth value noise in three dimensions, 0 to 1. The third is usually time. */
export function noise(x: number, y: number, z: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const u = fade(x - xi);
  const v = fade(y - yi);
  const w = fade(z - zi);
  const plane = (k: number) =>
    lerp(
      lerp(lattice(xi, yi, k), lattice(xi + 1, yi, k), u),
      lerp(lattice(xi, yi + 1, k), lattice(xi + 1, yi + 1, k), u),
      v,
    );
  return lerp(plane(zi), plane(zi + 1), w);
}

/** Two octaves of noise: broad shapes with some detail on them. Still 0 to 1. */
export function terrain(x: number, y: number, z: number): number {
  return (noise(x, y, z) * 2 + noise(x * 2.1 + 31.7, y * 2.1 + 11.3, z * 1.6 + 5.2)) / 3;
}

export function smoothstep(from: number, to: number, value: number): number {
  const at = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return fade(at);
}
