import { readInk, type Ink } from "./ink";
import { smoothstep } from "./noise";

/** What a scene is handed for one frame. All sizes are CSS pixels. */
export interface Frame {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  /** Seconds the backdrop has run. It stands still under reduced motion. */
  t: number;
  ink: Ink;
  /** The page's monospace family, for scenes that set type. */
  font: string;
  /**
   * How clear a point is of the hero's text: 0 behind it, 1 well away from it. Anything
   * brighter than surface1 must be scaled by this, so the text keeps its contrast.
   */
  clear(x: number, y: number): number;
  /** The same for a box: how clear its nearest edge is. */
  clearBox(x: number, y: number, width: number, height: number): number;
}

export interface Scene {
  draw(frame: Frame): void;
  /** The moment, in seconds, shown as the still frame under reduced motion. Motion starts from it. */
  still?: number;
  /** Frames per second. Slow scenes do not need the display's full rate. */
  fps?: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How far from the text a bright mark has to be before it is drawn at full strength. */
const FEATHER = 96;
/** How much of the scene is taken away behind the text, before the feathered edge adds to it. */
const FADE = 0.56;
/** Canvas pixels to fill at most, so a large or dense screen costs about the same as a laptop. */
const MAX_PIXELS = 2_600_000;

/**
 * The box around one block's text and controls themselves, or null when it shows none. The
 * blocks that hold them run the full width of the page, and most of that width is empty.
 */
function textBounds(content: HTMLElement, origin: DOMRect): Rect | null {
  const range = document.createRange();
  const boxes: DOMRect[] = [];
  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    boxes.push(range.getBoundingClientRect());
  }
  // Controls and icons are read too, and have no text node of their own size.
  for (const mark of content.querySelectorAll("button, svg")) boxes.push(mark.getBoundingClientRect());

  const seen = boxes.filter((box) => box.width > 0 && box.height > 0);
  if (seen.length === 0) return null;
  const left = Math.min(...seen.map((box) => box.left));
  const top = Math.min(...seen.map((box) => box.top));
  const right = Math.max(...seen.map((box) => box.right));
  const bottom = Math.max(...seen.map((box) => box.bottom));
  const pad = 16;
  return { x: left - origin.left - pad, y: top - origin.top - pad, w: right - left + pad * 2, h: bottom - top + pad * 2 };
}

/**
 * Runs a scene on a canvas behind `texts`, the blocks of the hero that hold something to read.
 * It sizes the canvas, keeps that text legible, draws at the scene's own rate, and stops drawing
 * whenever nobody can see it: scrolled away, in a hidden tab, or under reduced motion, where one
 * still frame stands in. Returns a function that stops it for good.
 */
export function runBackdrop(canvas: HTMLCanvasElement, texts: readonly HTMLElement[], scene: Scene): () => void {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  const ctx = context;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ink = readInk(canvas);
  const font = getComputedStyle(canvas).fontFamily;

  let width = 0;
  let height = 0;
  let quiet: Rect[] = [];
  let plate: HTMLCanvasElement | null = null;
  let t = scene.still ?? 0;
  let last = 0;
  let raf = 0;
  let onScreen = true;
  let stopped = false;

  const clearBox = (x: number, y: number, w: number, h: number) => {
    let nearest = FEATHER;
    for (const box of quiet) {
      const dx = Math.max(box.x - (x + w), 0, x - (box.x + box.w));
      const dy = Math.max(box.y - (y + h), 0, y - (box.y + box.h));
      nearest = Math.min(nearest, Math.hypot(dx, dy));
    }
    return smoothstep(0, FEATHER, nearest);
  };
  const clear = (x: number, y: number) => clearBox(x, y, 0, 0);

  /** A soft-edged mask the shape of the text blocks, used to fade the scene out there. Built once per size. */
  function buildPlate(): HTMLCanvasElement | null {
    if (quiet.length === 0) return null;
    const scale = 0.25;
    const sheet = document.createElement("canvas");
    sheet.width = Math.max(1, Math.ceil(width * scale));
    sheet.height = Math.max(1, Math.ceil(height * scale));
    const pen = sheet.getContext("2d");
    if (!pen) return null;
    pen.scale(scale, scale);
    pen.fillStyle = `rgb(0 0 0 / ${FADE})`;
    pen.shadowColor = `rgb(0 0 0 / ${FADE})`;
    pen.shadowBlur = FEATHER * 0.5 * scale;
    for (const box of quiet) pen.fillRect(box.x, box.y, box.w, box.h);
    return sheet;
  }

  function paint() {
    ctx.clearRect(0, 0, width, height);
    scene.draw({ ctx, width, height, t, ink, font, clear, clearBox });
    if (plate) {
      // Erasing, not painting: the canvas is see-through, so less scene means more page.
      ctx.globalCompositeOperation = "destination-out";
      ctx.drawImage(plate, 0, 0, width, height);
      ctx.globalCompositeOperation = "source-over";
    }
  }

  function measure() {
    const box = canvas.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    width = box.width;
    height = box.height;
    const density = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (width * height)));
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    quiet = texts.map((text) => textBounds(text, box)).filter((bounds) => bounds !== null);
    plate = buildPlate();
    paint();
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const interval = 1000 / (scene.fps ?? 30);
    if (last && now - last < interval - 2) return;
    // A long gap is a tab coming back, not time the scene should jump across.
    t += last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    paint();
  }

  /** Starts or stops the loop to match what can be seen. */
  function sync() {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    if (stopped) return;
    if (reduced.matches) {
      t = scene.still ?? 0;
      paint();
      return;
    }
    if (onScreen && !document.hidden) raf = requestAnimationFrame(frame);
  }

  const resizes = new ResizeObserver(measure);
  resizes.observe(canvas);
  for (const text of texts) resizes.observe(text);
  const sight = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
    sync();
  });
  sight.observe(canvas);
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", sync);
  // Web fonts change how wide the text is, and so where it must be kept clear.
  void document.fonts.ready.then(() => {
    if (!stopped) measure();
  });

  measure();
  sync();

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    resizes.disconnect();
    sight.disconnect();
    document.removeEventListener("visibilitychange", sync);
    reduced.removeEventListener("change", sync);
  };
}
