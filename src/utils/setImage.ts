// Lays out a Set Builder set as a picture and downloads it as a PNG (setGif.ts
// animates the same layout).

import { PIVOT_X, PIVOT_Y, ROW_STEP as STEP } from './frogArt';

// 'app' has the look of the game's own set window.
export type SetImageMode = 'light' | 'dark' | 'app';

// What's shown around the frogs; anything empty is left out.
export interface SetText {
  title:    string;
  minLevel: string; // small, left of the title
  code:     string; // the whole set's string
  list:     { texts: string[]; strong?: boolean }[]; // the frog list's columns, each with a text per frog
}

// The downloaded file's name, apart from its extension.
export interface SetFileName { title: string; suffix: string }

// The site's own light and dark colors (index.css), and the game's, from a
// screenshot (.set-stage.is-app in App.css shows the same ones).
const COLORS = {
  light: { bg: '#ffffff', title: '#08060d', heading: '#08060d', text: '#6b6375', border: '#e5e4e7' },
  dark:  { bg: '#16171d', title: '#f3f4f6', heading: '#f3f4f6', text: '#9ca3af', border: '#2e303a' },
  app:   { bg: '#e2c17f', title: '#ffffff', heading: '#2b1709', text: '#4a2c14', border: '#8f6d3c' },
};
const APP_BG_END = '#b6955a'; // the tan darkens toward the bottom
const APP_BAND = '#a1b151';   // green, behind the title
const APP_FRAME = '#74371a';
// The rim between the frame and the tan: lit at the top, in shadow at the bottom.
const APP_RIM = '#e2c189', APP_RIM_END = '#471a08';
const FONT = "system-ui, 'Segoe UI', Roboto, sans-serif";

// Same geometry as .frog-row in App.css, in sprite pixels.
const ROW_H = 186, EYE_LINE = 93;
const OVERHANG = 34; // how far the end frogs' feet reach past their slots

const PAD = 40;
const TITLE_SIZE = 40, TITLE_H = 68, MIN_LEVEL_GAP = 28;
const LIST_SIZE = 24, LINE_H = 38, LIST_GAP = 28, COL_GAP = 48;
const CODE_GAP = 6; // between the separator and the set's code
const FRAME = 16, RIM = 6, FRAME_RADIUS = 24; // app mode's border
const BAND_H = 84, BAND_GAP = 30;             // and its title band

const toRgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// Shades from one color to another. Gradients are drawn as this many flat strips,
// too close in color to tell apart, so that a GIF's palette can hold them exactly.
const SHADES = 24;
function shades(from: string, to: string): number[][] {
  const a = toRgb(from), b = toRgb(to);
  return Array.from({ length: SHADES }, (_, i) => a.map((v, k) => Math.round(v + ((b[k] - v) * i) / (SHADES - 1))));
}

// A canvas sized for the set, and a function that draws the set on it from the
// frogs' sprite canvases (a missing one leaves a gap). `flat` is
// the RGB of every flat color in the background, the main one first.
export function createSetCanvas({ count, text, mode, readBack = false }: {
  count: number; text: SetText; mode: SetImageMode;
  readBack?: boolean; // the pixels will be read repeatedly
}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: readBack })!;
  const width = (text: string, font: string) => { ctx.font = font; return ctx.measureText(text).width; };

  const titleFont = `600 ${TITLE_SIZE}px ${FONT}`;
  const listFont  = `400 ${LIST_SIZE}px ${FONT}`;
  const rowW = count * STEP + OVERHANG * 2;
  const numW  = 34;
  const { title, minLevel, code, list } = text;
  const colW  = list.map(col => Math.max(...col.texts.map(t => width(t, listFont))));
  const listW = list.length ? numW + colW.reduce((a, b) => a + b + COL_GAP) : 0;
  const codeW = width(code, listFont);
  const titleW = width(title, titleFont);
  const minW   = minLevel ? width(minLevel, listFont) + (title ? MIN_LEVEL_GAP : 0) : 0;
  const header = !!(title || minLevel);

  const app = mode === 'app';
  const pad = app ? FRAME + PAD : PAD;
  const titleY = app ? FRAME + (RIM + BAND_H) / 2 : PAD + TITLE_SIZE / 2;
  const rowY = !header ? pad : app ? FRAME + BAND_H + BAND_GAP : PAD + TITLE_H;

  const W = Math.ceil(Math.max(rowW, minW + titleW, listW, codeW)) + pad * 2;
  const H = rowY + ROW_H + pad
    + (code || list.length ? LIST_GAP : 0)
    + (code ? CODE_GAP + LINE_H : 0)
    + (list.length ? LIST_GAP + LINE_H * count : 0);
  canvas.width = W;
  canvas.height = H;

  const c = COLORS[mode];
  const tan = shades(c.bg, APP_BG_END), rim = shades(APP_RIM, APP_RIM_END);
  const flat = app ? [...tan, ...rim, toRgb(APP_BAND), toRgb(APP_FRAME)] : [toRgb(c.bg)];

  const paintApp = () => {
    ctx.fillStyle = APP_FRAME;
    ctx.fillRect(0, 0, W, H);
    // A rounded box this far in from the edges, shaded from top to bottom.
    const box = (inset: number, colors: number[][], band = false) => {
      const h = H - inset * 2, at = (i: number) => inset + Math.round((h * i) / colors.length);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(inset, inset, W - inset * 2, h, FRAME_RADIUS + FRAME - inset);
      ctx.clip();
      colors.forEach((rgb, i) => {
        ctx.fillStyle = `rgb(${rgb.join()})`;
        ctx.fillRect(0, at(i), W, at(i + 1) - at(i));
      });
      if (band) {
        ctx.fillStyle = APP_BAND;
        ctx.fillRect(0, 0, W, FRAME + BAND_H);
      }
      ctx.restore();
    };
    box(FRAME, rim);
    box(FRAME + RIM, tan, header);
  };

  const paint = (sprites: (HTMLCanvasElement | null)[]) => {
    if (app) paintApp();
    else {
      ctx.fillStyle = c.bg;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.textBaseline = 'middle';
    let y = rowY;

    if (title) {
      ctx.font = titleFont;
      ctx.fillStyle = c.title;
      ctx.textAlign = 'center';
      // Centered, unless the level beside it needs the room.
      ctx.fillText(title, Math.max(W / 2, pad + minW + titleW / 2), titleY);
    }
    if (minLevel) {
      ctx.font = listFont;
      ctx.fillStyle = app ? c.title : c.text;
      ctx.textAlign = 'left';
      ctx.fillText(minLevel, pad, titleY);
    }

    const firstX = W / 2 - ((count - 1) * STEP) / 2;
    sprites.forEach((sprite, i) => {
      if (!sprite) return;
      ctx.save();
      ctx.translate(Math.round(firstX + i * STEP), y + EYE_LINE);
      if (i % 2) ctx.rotate(Math.PI);
      ctx.drawImage(sprite, -PIVOT_X, -PIVOT_Y);
      ctx.restore();
    });
    y += ROW_H;

    if (code || list.length) {
      y += LIST_GAP;
      ctx.fillStyle = c.border;
      ctx.fillRect(pad, y, W - pad * 2, 1);
    }
    ctx.font = listFont;
    if (code) {
      y += CODE_GAP;
      ctx.fillStyle = c.text;
      ctx.textAlign = 'center';
      ctx.fillText(code, W / 2, y + LINE_H / 2);
      y += LINE_H;
    }
    if (list.length) {
      y += LIST_GAP;
      const column = (texts: string[], x: number, color: string) => {
        ctx.fillStyle = color;
        texts.forEach((t, i) => ctx.fillText(t, x, y + LINE_H * i + LINE_H / 2));
      };
      let x = (W - listW) / 2;
      ctx.textAlign = 'left';
      column(list[0].texts.map((_, i) => `${i + 1}.`), x, c.text);
      x += numW;
      list.forEach((col, k) => {
        column(col.texts, x, col.strong ? c.heading : c.text);
        x += colW[k] + COL_GAP;
      });
    }
  };

  return { canvas, ctx, flat, paint };
}

export function saveSetFile(blob: Blob, { title, suffix }: SetFileName, extension: string): void {
  // Characters Windows, macOS or Linux don't allow in file names.
  const base = title.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '') || 'Frog Set';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${base}${suffix}${extension}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadSetImage({ slots, text, mode, fileName }: {
  slots: HTMLElement[]; // the on-page .frog-row-slot elements, in order
  text:  SetText;
  mode:  SetImageMode;
  fileName: SetFileName;
}): Promise<void> {
  // Copying the canvases on the page saves exactly what's showing, including an
  // animated frog's current frame.
  const sprites = slots.map(s => s.querySelector('canvas'));
  if (sprites.some(c => c && !c.dataset.drawn)) throw new Error('The frogs are still loading. Try again in a moment.');

  const { canvas, paint } = createSetCanvas({ count: slots.length, text, mode });
  paint(sprites);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Your browser could not create the image.');
  saveSetFile(blob, fileName, '.png');
}
