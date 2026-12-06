import { mix, rgba } from "../ink";
import { smoothstep, terrain } from "../noise";
import type { Scene } from "../runner";

/*
 * Weather set in type. A grid of the page's own monospace, where each cell shows how dense a
 * slow noise field is at that point: nothing, then lighter marks, then heavier ones. The field
 * drifts and changes shape like cloud cover.
 */

const CELL_W = 15;
const CELL_H = 24;
/** Light to heavy, with no dashes: a run of them reads as a ruled line, not as cloud. */
const RAMP = ".:+*#";
/** How many shades the field is drawn in, so the fill colour changes that many times a frame. */
const SHADES = 4;

export function createGlyphs(): Scene {
  const cells: { glyph: string; x: number; y: number }[][] = Array.from({ length: SHADES }, () => []);

  return {
    still: 20,
    fps: 16,
    draw({ ctx, width, height, t, ink, font, clear, weight }) {
      for (const shade of cells) shade.length = 0;
      const cols = Math.ceil(width / CELL_W);
      const rows = Math.ceil(height / CELL_H);
      for (let row = 0; row < rows; row += 1) {
        // Below the hero, where the page is read, the weather thins out.
        const strength = weight(row * CELL_H + CELL_H / 2);
        for (let col = 0; col < cols; col += 1) {
          // A little grain per cell breaks the field's edges up, so they do not read as rings.
          const grain = (((col * 7919 + row * 104729) % 97) / 97 - 0.5) * 0.07;
          const x = col * CELL_W + CELL_W / 2;
          const y = row * CELL_H + CELL_H / 2;
          // Near text the field thins, the same as it does at its own edges, so it parts around
          // each line instead of stopping at a box.
          const density =
            smoothstep(0.4, 0.7, terrain(col * 0.042 + t * 0.02, row * 0.066, t * 0.035) + grain) * strength * clear(x, y);
          if (density <= 0.02) continue;
          const shade = Math.min(SHADES - 1, Math.floor(density * (SHADES - 1) + 0.5));
          const glyph = RAMP[Math.min(RAMP.length - 1, Math.floor(density * RAMP.length))];
          cells[shade].push({ glyph, x, y });
        }
      }

      ctx.font = `500 12px ${font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const shades = [
        rgba(ink.surface0),
        rgba(mix(ink.surface0, ink.surface1, 0.7)),
        rgba(mix(ink.surface1, ink.overlay1, 0.3)),
        rgba(mix(ink.surface1, ink.overlay1, 0.75)),
      ];
      cells.forEach((shade, i) => {
        ctx.fillStyle = shades[i];
        for (const cell of shade) ctx.fillText(cell.glyph, cell.x, cell.y);
      });
    },
  };
}
