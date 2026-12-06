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
   * How clear a point is of text: 0 on a line of text and right around it, rising to 1 a short
   * way off. A scene dims by this, down to marks faint enough that text keeps its contrast over
   * them at 0, so the field carries on behind the text instead of stopping around it.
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

/** What the backdrop keeps clear of. Blocks scroll with the page; `live` ones are measured every frame. */
export interface Quiet {
  /** Blocks of the hero, where the weather may sit closer to the text. */
  hero: readonly HTMLElement[];
  /** Blocks that are read below the hero: kept clearer. */
  page: readonly HTMLElement[];
  /**
   * Blocks measured every frame: ones that stay put while the page scrolls, such as a sticky
   * index, and ones that come and go, such as a cue that fades out. A hidden one is left out.
   */
  live: readonly HTMLElement[];
  /** The hero's screen, where the weather is at full strength. */
  heroScreen: HTMLElement | null;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  /** How far from this text the weather takes to come back to full strength. */
  reach: number;
}

/** How far from the text weather comes back, beside the hero's large type and beside text that is read. */
const REACH_HERO = 28;
const REACH_PAGE = 44;
/** Room kept clear right around each line, so no glyph touches a letter. */
const PAD_X = 6;
const PAD_Y = 4;
/** How strong the weather is below the hero, as a share of the hero's. */
const BELOW_HERO = 0.55;
/** Seconds of drift added per pixel scrolled: scrolling stirs the weather. */
const WIND = 0.004;
/** Canvas pixels to fill at most, so a large or dense screen costs about the same as a laptop. */
const MAX_PIXELS = 2_600_000;
/** Height of the bands the lines are sorted into, so each point checks only the lines near it. */
const BAND = 32;

/**
 * One box per line of text, per control and per drawn mark inside a block, in viewport
 * coordinates. The weather follows the shape of the text, line by line, instead of stopping at
 * the edge of the block around it.
 */
function lineBoxes(content: HTMLElement, reach: number): Rect[] {
  const range = document.createRange();
  const boxes: Rect[] = [];
  const add = (left: number, top: number, width: number, height: number) => {
    if (width < 2 || height < 2) return;
    boxes.push({ x: left - PAD_X, y: top - PAD_Y, w: width + PAD_X * 2, h: height + PAD_Y * 2, reach });
  };
  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    for (const line of range.getClientRects()) add(line.left, line.top, line.width, line.height);
  }
  // Controls, icons and drawn marks are read too. Their layout size is used, not the drawn one,
  // so a bar that is still to draw itself in is kept clear at its full length.
  for (const mark of content.querySelectorAll<HTMLElement>("button, svg, [data-quiet]")) {
    const box = mark.getBoundingClientRect();
    add(box.left, box.top, mark.offsetWidth || box.width, mark.offsetHeight || box.height);
  }
  return boxes;
}

/**
 * Runs a scene on a canvas fixed behind the whole page. It sizes the canvas, keeps the weather
 * off the text wherever it is on screen, draws at the scene's own rate, lets scrolling stir it,
 * and stops drawing in a hidden tab. Under reduced motion one still frame stands in, and it only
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
  /** Lines in page coordinates. */
  let lines: Rect[] = [];
  /** Lines near each band of the viewport, in viewport coordinates, for the frame being drawn. */
  let bands: Rect[][] = [];
  let heroBottom = 0;
  let t = scene.still ?? 0;
  let last = 0;
  let raf = 0;
  let pending = 0;
  let lastScroll = window.scrollY;
  let stopped = false;

  const clear = (x: number, y: number) => {
    const band = bands[Math.floor(y / BAND)];
    if (!band) return 1;
    let nearest = 1;
    for (const box of band) {
      const dx = Math.max(box.x - x, 0, x - (box.x + box.w));
      const dy = Math.max(box.y - y, 0, y - (box.y + box.h));
      if (dx >= box.reach || dy >= box.reach) continue;
      nearest = Math.min(nearest, Math.hypot(dx, dy) / box.reach);
      if (nearest === 0) return 0;
    }
    return smoothstep(0, 1, nearest);
  };

  const weight = (y: number) => {
    const edge = heroBottom - window.scrollY;
    return BELOW_HERO + (1 - BELOW_HERO) * (1 - smoothstep(edge - 160, edge + 160, y));
  };

  /** Sorts the lines on screen into bands, so a point only measures the lines that can reach it. */
  function sort(scroll: number) {
    const live = quiet.live
      .filter((el) => el.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true)
      .flatMap((el) => lineBoxes(el, REACH_PAGE));
    bands = Array.from({ length: Math.ceil(height / BAND) + 1 }, () => []);
    const place = (box: Rect) => {
      const first = Math.max(0, Math.floor((box.y - box.reach) / BAND));
      const end = Math.min(bands.length - 1, Math.floor((box.y + box.h + box.reach) / BAND));
      for (let i = first; i <= end; i += 1) bands[i].push(box);
    };
    for (const line of lines) {
      const y = line.y - scroll;
      if (y + line.h + line.reach < 0 || y - line.reach > height) continue;
      place({ ...line, y });
    }
    for (const box of live) place(box);
  }

  function paint() {
    sort(window.scrollY);
    ctx.clearRect(0, 0, width, height);
    scene.draw({ ctx, width, height, t, ink, font, clear, weight });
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
    const scroll = window.scrollY;
    lines = [
      ...quiet.hero.flatMap((el) => lineBoxes(el, REACH_HERO)),
      ...quiet.page.flatMap((el) => lineBoxes(el, REACH_PAGE)),
    ].map((line) => ({ ...line, y: line.y + scroll }));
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
