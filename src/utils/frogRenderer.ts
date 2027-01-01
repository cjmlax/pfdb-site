// Draws frogs live on canvases, using the shared drawing code in frogArt.ts.
// Each frame is mixed in one pixel loop over plain arrays and written to the
// canvas with a single putImageData, so it costs no temporary canvases. Static
// frogs are drawn once; Chroma and animated-pattern frogs join one shared
// requestAnimationFrame loop while they're on screen.

import { VIEW_H, VIEW_W, animSource, createFrogPainter, type FrogLook, type Pixels } from './frogArt';

const SPRITE_BASE    = `${import.meta.env.BASE_URL}sprites/frog_base_256.png`;
const SPRITE_OVERLAY = `${import.meta.env.BASE_URL}sprites/overlay_256.png`;

// ── Sprite loading ────────────────────────────────────────────────────────

const spriteCache = new Map<string, Promise<Pixels>>();

// Decodes a sprite to raw RGBA once per URL. cell crops to the left 256×256
// (the adult); textures keep their own size. No color-space conversion, so the
// masks' grays — and the sparkle timing stored in channel ratios — reach the
// math unchanged.
function loadPixels(url: string, cell: boolean): Promise<Pixels> {
  const key = `${cell ? 'c' : 't'}:${url}`;
  let p = spriteCache.get(key);
  if (!p) {
    p = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`sprite ${res.status}: ${url}`);
      const bmp = await createImageBitmap(await res.blob(), {
        premultiplyAlpha: 'none', colorSpaceConversion: 'none',
      });
      const w = cell ? 256 : bmp.width, h = cell ? 256 : bmp.height;
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(bmp, 0, 0, w, h, 0, 0, w, h);
      bmp.close();
      return { data: ctx.getImageData(0, 0, w, h).data, w, h };
    })();
    p.catch(() => spriteCache.delete(key)); // let a failed fetch retry next time
    spriteCache.set(key, p);
  }
  return p;
}

// ── Renderer ──────────────────────────────────────────────────────────────

export interface FrogRenderer {
  animated: boolean;
  draw(tSec: number): void;
}

// Loads every layer the frog needs and returns a renderer bound to the canvas.
// `loop` is for recording a loop; see createFrogPainter.
export async function createFrogRenderer(
  canvas: HTMLCanvasElement, look: FrogLook, opts: { loop?: boolean } = {},
): Promise<FrogRenderer> {
  const animFrom = animSource(look);
  const [base, pattern, overlay, extra, anim] = await Promise.all([
    loadPixels(SPRITE_BASE, true),
    loadPixels(look.pattern, true),
    loadPixels(SPRITE_OVERLAY, true),
    look.extra ? loadPixels(look.extra, true) : null,
    animFrom ? loadPixels(animFrom.source, animFrom.cell) : null,
  ]);
  const painter = createFrogPainter(look, { base, pattern, overlay, extra, anim }, opts);

  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d')!;
  const out = ctx.createImageData(VIEW_W, VIEW_H);
  return {
    animated: painter.animated,
    draw(tSec) {
      painter.draw(tSec, out.data);
      ctx.putImageData(out, 0, 0);
    },
  };
}

// ── Shared animation loop ─────────────────────────────────────────────────
// One rAF loop drives every moving frog on screen, and stops when none are.

const active = new Set<FrogRenderer>();
let rafId = 0;

function tick(now: number) {
  const t = now / 1000;
  active.forEach(f => f.draw(t));
  rafId = active.size ? requestAnimationFrame(tick) : 0;
}

export function startAnimating(f: FrogRenderer) {
  active.add(f);
  if (!rafId) rafId = requestAnimationFrame(tick);
}

export function stopAnimating(f: FrogRenderer) {
  active.delete(f);
}
