import { readInk, type Ink } from "./ink";
import { smoothstep } from "./noise";

/** What a scene is handed for one frame. All sizes are CSS pixels in the viewport. */
export interface Frame {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  /** Seconds the backdrop has run, plus the wind from scrolling. It stands still under reduced motion. */
  t: number;
  ink: Ink;
  /** The page's monospace family, for scenes that set type. */
  font: string;
  /**
   * How clear a point is of text: 0 behind it, 1 well away from it. Anything brighter than
   * surface1 must be scaled by this, so the text keeps its contrast.
   */
  clear(x: number, y: number): number;
  /** How much weather a point gets: 1 on the hero's screen, less where the page is read. */
  weight(y: number): number;
}

export interface Scene {
  draw(frame: Frame): void;
  /** The moment, in seconds, shown as the still frame under reduced motion. Motion starts from it. */
  still?: number;
  /** Frames per second. Slow scenes do not need the display's full rate. */
  fps?: number;
}

/** What the backdrop keeps clear of. Blocks scroll with the page; `pinned` ones are measured every frame. */
export interface Quiet {
  /** Blocks of the hero, where the weather may sit closer to the text. */
  hero: readonly HTMLElement[];
  /** Blocks that are read below the hero: kept clearer. */
  page: readonly HTMLElement[];
  /** Blocks that stay put while the page scrolls, such as a sticky index. */
  pinned: readonly HTMLElement[];
  /** The hero's screen, where the weather is at full strength. */
  heroScreen: HTMLElement | null;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  /** How much of the scene is taken away behind this block. */
  fade: number;
}

/** How far from text a bright mark has to be before it is drawn at full strength. */
const FEATHER = 96;
/** How much of the scene is taken away behind the hero's text, and behind text that is read. */
const FADE_HERO = 0.56;
const FADE_PAGE = 0.92;
/** How strong the weather is below the hero, as a share of the hero's. */
const BELOW_HERO = 0.55;
/** Seconds of drift added per pixel scrolled: scrolling stirs the weather. */
const WIND = 0.004;
/** Canvas pixels to fill at most, so a large or dense screen costs about the same as a laptop. */
const MAX_PIXELS = 2_600_000;
/** The page mask is drawn at this scale; its edges are feathered, so detail is not needed. */
const PLATE_SCALE = 0.25;
const PAD = 16;

/**
 * The box around one block's text and controls themselves, in page coordinates, or null when it
 * shows none. Blocks run the full width of their column, and most of that width is empty.
 */
function textBounds(content: HTMLElement, fade: number): Rect | null {
  const range = document.createRange();
  const boxes: DOMRect[] = [];
  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    boxes.push(range.getBoundingClientRect());
  }
  // Controls, icons and drawn marks are read too, and have no text node of their own size.
  for (const mark of content.querySelectorAll("button, svg, [data-quiet]")) boxes.push(mark.getBoundingClientRect());

  const seen = boxes.filter((box) => box.width > 0 && box.height > 0);
  if (seen.length === 0) return null;
  const left = Math.min(...seen.map((box) => box.left));
  const top = Math.min(...seen.map((box) => box.top));
  const right = Math.max(...seen.map((box) => box.right));
  const bottom = Math.max(...seen.map((box) => box.bottom));
  return {
    x: left - PAD,
    y: top + window.scrollY - PAD,
    w: right - left + PAD * 2,
    h: bottom - top + PAD * 2,
    fade,
  };
}

/**
 * Runs a scene on a canvas fixed behind the whole page. It sizes the canvas, keeps the text
 * legible wherever it is on screen, draws at the scene's own rate, lets scrolling stir it, and
 * stops drawing in a hidden tab. Under reduced motion one still frame stands in, and it only
 * repaints to keep text clear as the page scrolls. Returns a function that stops it for good.
 */
export function runBackdrop(canvas: HTMLCanvasElement, quiet: Quiet, scene: Scene): () => void {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  const ctx = context;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ink = readInk(canvas);
  const font = getComputedStyle(canvas).fontFamily;

  let width = 0;
  let height = 0;
  /** Blocks in page coordinates. */
  let blocks: Rect[] = [];
  /** Blocks in viewport coordinates for the frame being drawn. */
  let near: Rect[] = [];
  let plate: HTMLCanvasElement | null = null;
  let plateHeight = 0;
  let heroBottom = 0;
  let t = scene.still ?? 0;
  let last = 0;
  let raf = 0;
  let pending = 0;
  let lastScroll = window.scrollY;
  let stopped = false;

  const clear = (x: number, y: number) => {
    let nearest = FEATHER;
    for (const box of near) {
      const dx = Math.max(box.x - x, 0, x - (box.x + box.w));
      const dy = Math.max(box.y - y, 0, y - (box.y + box.h));
      nearest = Math.min(nearest, Math.hypot(dx, dy));
    }
    return smoothstep(0, FEATHER, nearest);
  };

  const weight = (y: number) => {
    const edge = heroBottom - window.scrollY;
    return BELOW_HERO + (1 - BELOW_HERO) * (1 - smoothstep(edge - 160, edge + 160, y));
  };

  /** A soft-edged mask the shape of the page's text blocks, drawn once per layout. */
  function buildPlate() {
    plateHeight = document.documentElement.scrollHeight;
    const sheet = document.createElement("canvas");
    sheet.width = Math.max(1, Math.ceil(width * PLATE_SCALE));
    sheet.height = Math.max(1, Math.ceil(plateHeight * PLATE_SCALE));
    const pen = sheet.getContext("2d");
    if (!pen) {
      plate = null;
      return;
    }
    pen.scale(PLATE_SCALE, PLATE_SCALE);
    pen.shadowBlur = FEATHER * 0.5 * PLATE_SCALE;
    for (const box of blocks) {
      pen.fillStyle = pen.shadowColor = `rgb(0 0 0 / ${box.fade})`;
      pen.fillRect(box.x, box.y, box.w, box.h);
    }
    plate = sheet;
  }

  function paint() {
    const scroll = window.scrollY;
    const pinned = quiet.pinned
      .map((el) => el.getBoundingClientRect())
      .filter((box) => box.width > 0 && box.height > 0)
      .map((box) => ({ x: box.left - PAD, y: box.top - PAD, w: box.width + PAD * 2, h: box.height + PAD * 2, fade: FADE_PAGE }));
    near = blocks
      .map((box) => ({ ...box, y: box.y - scroll }))
      .filter((box) => box.y + box.h > -FEATHER && box.y < height + FEATHER)
      .concat(pinned);

    ctx.clearRect(0, 0, width, height);
    scene.draw({ ctx, width, height, t, ink, font, clear, weight });

    // Erasing, not painting: the canvas is see-through, so less scene means more page.
    ctx.globalCompositeOperation = "destination-out";
    if (plate) {
      const top = scroll * PLATE_SCALE;
      const tall = Math.min(height, plateHeight - scroll) * PLATE_SCALE;
      if (tall > 0) ctx.drawImage(plate, 0, top, width * PLATE_SCALE, tall, 0, 0, width, tall / PLATE_SCALE);
    }
    ctx.filter = `blur(${FEATHER * 0.25}px)`;
    for (const box of pinned) {
      ctx.fillStyle = `rgb(0 0 0 / ${box.fade})`;
      ctx.fillRect(box.x, box.y, box.w, box.h);
    }
    ctx.filter = "none";
    ctx.globalCompositeOperation = "source-over";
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
    heroBottom = quiet.heroScreen ? quiet.heroScreen.getBoundingClientRect().bottom + window.scrollY : 0;
    blocks = [
      ...quiet.hero.map((el) => textBounds(el, FADE_HERO)),
      ...quiet.page.map((el) => textBounds(el, FADE_PAGE)),
    ].filter((rect) => rect !== null);
    buildPlate();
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
    if (!document.hidden) raf = requestAnimationFrame(frame);
  }

  /** Scrolling moves the text over the weather, so the mask has to follow it at once. */
  function onScroll() {
    const scroll = window.scrollY;
    if (!reduced.matches) t += Math.min(Math.abs(scroll - lastScroll) * WIND, 0.5);
    lastScroll = scroll;
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      paint();
    });
  }

  let measuring = 0;
  /** Layout changes arrive in bursts (fonts, the repository list); measure once per burst. */
  function remeasure() {
    cancelAnimationFrame(measuring);
    measuring = requestAnimationFrame(measure);
  }

  const resizes = new ResizeObserver(remeasure);
  resizes.observe(canvas);
  resizes.observe(document.body);
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("scroll", onScroll, { passive: true });
  reduced.addEventListener("change", sync);
  // Web fonts change how wide the text is, and so where it must be kept clear.
  void document.fonts.ready.then(() => {
    if (!stopped) remeasure();
  });

  measure();
  sync();

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    cancelAnimationFrame(pending);
    cancelAnimationFrame(measuring);
    resizes.disconnect();
    document.removeEventListener("visibilitychange", sync);
    window.removeEventListener("scroll", onScroll);
    reduced.removeEventListener("change", sync);
  };
}
