import { mix, rgba } from "../ink";
import { terrain } from "../noise";
import type { Scene } from "../runner";

/*
 * A survey map of ground that is slowly moving. The contour lines of a noise field, with every
 * fourth one drawn heavier the way a map marks its index contours.
 */

/** The spacing of the grid the heights are sampled on. */
const STEP = 22;
const LEVELS = 13;
const LOWEST = 0.24;
const HIGHEST = 0.78;
/** How much of the field one pixel covers: smaller makes broader hills. */
const ZOOM = 0.0026;

export function createContours(): Scene {
  let heights = new Float32Array(0);

  return {
    still: 30,
    fps: 24,
    draw({ ctx, width, height, t, ink, clear }) {
      const cols = Math.ceil(width / STEP) + 1;
      const rows = Math.ceil(height / STEP) + 1;
      if (heights.length !== cols * rows) heights = new Float32Array(cols * rows);
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          heights[row * cols + col] = terrain(col * STEP * ZOOM + t * 0.004, row * STEP * ZOOM, t * 0.02);
        }
      }

      ctx.lineJoin = "round";
      for (let level = 0; level < LEVELS; level += 1) {
        const at = LOWEST + ((HIGHEST - LOWEST) * level) / (LEVELS - 1);
        const index = level % 4 === 1;
        const plain = new Path2D();
        // The part of an index contour that is clear of the text, drawn brighter.
        const bright = new Path2D();
        for (let row = 0; row < rows - 1; row += 1) {
          for (let col = 0; col < cols - 1; col += 1) {
            const a = heights[row * cols + col];
            const b = heights[row * cols + col + 1];
            const c = heights[(row + 1) * cols + col + 1];
            const d = heights[(row + 1) * cols + col];
            const kind = (a > at ? 8 : 0) | (b > at ? 4 : 0) | (c > at ? 2 : 0) | (d > at ? 1 : 0);
            if (kind === 0 || kind === 15) continue;
            const x = col * STEP;
            const y = row * STEP;
            // Where the contour crosses each edge of the cell.
            const top: [number, number] = [x + (STEP * (at - a)) / (b - a), y];
            const rightEdge: [number, number] = [x + STEP, y + (STEP * (at - b)) / (c - b)];
            const bottom: [number, number] = [x + (STEP * (at - d)) / (c - d), y + STEP];
            const leftEdge: [number, number] = [x, y + (STEP * (at - a)) / (d - a)];
            const path = index && clear(x + STEP / 2, y + STEP / 2) > 0.98 ? bright : plain;
            const line = (from: [number, number], to: [number, number]) => {
              path.moveTo(from[0], from[1]);
              path.lineTo(to[0], to[1]);
            };
            switch (kind) {
              case 1: case 14: line(leftEdge, bottom); break;
              case 2: case 13: line(bottom, rightEdge); break;
              case 3: case 12: line(leftEdge, rightEdge); break;
              case 4: case 11: line(top, rightEdge); break;
              case 6: case 9: line(top, bottom); break;
              case 7: case 8: line(leftEdge, top); break;
              case 5: line(leftEdge, top); line(bottom, rightEdge); break;
              case 10: line(leftEdge, bottom); line(top, rightEdge); break;
            }
          }
        }
        ctx.lineWidth = index ? 1.25 : 1;
        ctx.strokeStyle = rgba(index ? ink.surface1 : mix(ink.surface0, ink.surface1, 0.3));
        ctx.stroke(plain);
        if (index) {
          ctx.strokeStyle = rgba(mix(ink.surface1, ink.overlay1, 0.6));
          ctx.stroke(bright);
        }
      }
    },
  };
}
