// Lays out a Set Builder set as a picture and downloads it as a PNG (setGif.ts
// animates the same layout).

import { PIVOT_X, PIVOT_Y, ROW_STEP as STEP } from './frogArt';

export type SetImageMode = 'light' | 'dark';

// The detailed image also lists the frogs and their levels.
export interface SetDetails {
  frogs:    { name: string; level: number | null }[];
  minLevel: number | null;
}

// The site's own light and dark colors (index.css).
const COLORS = {
  light: { bg: '#ffffff', heading: '#08060d', text: '#6b6375', border: '#e5e4e7' },
  dark:  { bg: '#16171d', heading: '#f3f4f6', text: '#9ca3af', border: '#2e303a' },
};
const FONT = "system-ui, 'Segoe UI', Roboto, sans-serif";

// Same geometry as .frog-row in App.css, in sprite pixels.
const ROW_H = 186, EYE_LINE = 93;
const OVERHANG = 34; // how far the end frogs' feet reach past their slots

const PAD = 40;
const TITLE_SIZE = 40, TITLE_H = 68;
const LIST_SIZE = 24, LINE_H = 38, LIST_GAP = 28, COL_GAP = 48;

const levelText = (n: number | null) => `Level: ${n ?? '—'}`;

// A canvas sized for the set, and a function that draws the set on it from the
// frogs' sprite canvases (a missing one leaves a gap). `bg` is its background RGB.
export function createSetCanvas({ count, title, mode, details, readBack = false }: {
  count: number; title: string; mode: SetImageMode; details?: SetDetails;
  readBack?: boolean; // the pixels will be read repeatedly
}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: readBack })!;
  const width = (text: string, font: string) => { ctx.font = font; return ctx.measureText(text).width; };

  const titleFont = `600 ${TITLE_SIZE}px ${FONT}`;
  const listFont  = `400 ${LIST_SIZE}px ${FONT}`;
  const boldFont  = `600 ${LIST_SIZE}px ${FONT}`;
  const rowW = count * STEP + OVERHANG * 2;
  const minText = `Minimum Level: ${details?.minLevel ?? '—'}`;
  const numW   = 34;
  const nameW  = details ? Math.max(...details.frogs.map(f => width(f.name, listFont))) : 0;
  const levelW = details ? Math.max(...details.frogs.map(f => width(levelText(f.level), listFont))) : 0;
  const listW  = details ? Math.max(numW + nameW + COL_GAP + levelW, width(minText, boldFont)) : 0;

  const W = Math.ceil(Math.max(rowW, title ? width(title, titleFont) : 0, listW)) + PAD * 2;
  const H = PAD * 2 + (title ? TITLE_H : 0) + ROW_H
    + (details ? LIST_GAP * 2 + LINE_H * (details.frogs.length + 1) : 0);
  canvas.width = W;
  canvas.height = H;

  const c = COLORS[mode];
  const bg = [1, 3, 5].map(i => parseInt(c.bg.slice(i, i + 2), 16));

  const paint = (sprites: (HTMLCanvasElement | null)[]) => {
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'middle';
    let y = PAD;

    if (title) {
      ctx.font = titleFont;
      ctx.fillStyle = c.heading;
      ctx.textAlign = 'center';
      ctx.fillText(title, W / 2, y + TITLE_SIZE / 2);
      y += TITLE_H;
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

    if (details) {
      y += LIST_GAP;
      ctx.fillStyle = c.border;
      ctx.fillRect(PAD, y, W - PAD * 2, 1);
      y += LIST_GAP;

      const left = (W - listW) / 2, right = left + listW;
      const line = (n: number) => y + LINE_H * n + LINE_H / 2;
      ctx.font = boldFont;
      ctx.fillStyle = c.heading;
      ctx.textAlign = 'center';
      ctx.fillText(minText, W / 2, line(0));
      ctx.font = listFont;
      details.frogs.forEach((f, i) => {
        ctx.textAlign = 'left';
        ctx.fillStyle = c.text;
        ctx.fillText(`${i + 1}.`, left, line(i + 1));
        ctx.fillStyle = c.heading;
        ctx.fillText(f.name, left + numW, line(i + 1));
        ctx.textAlign = 'right';
        ctx.fillStyle = c.text;
        ctx.fillText(levelText(f.level), right, line(i + 1));
      });
    }
  };

  return { canvas, ctx, bg, paint };
}

export function saveSetFile(blob: Blob, title: string, suffix: string): void {
  // Characters Windows, macOS or Linux don't allow in file names.
  const base = title.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '') || 'Frog Set';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${base}${suffix}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadSetImage({ slots, title, mode, details }: {
  slots: HTMLElement[]; // the on-page .frog-row-slot elements, in order
  title: string;
  mode:  SetImageMode;
  details?: SetDetails;
}): Promise<void> {
  // Copying the canvases on the page saves exactly what's showing, including an
  // animated frog's current frame.
  const sprites = slots.map(s => s.querySelector('canvas'));
  if (sprites.some(c => c && !c.dataset.drawn)) throw new Error('The frogs are still loading. Try again in a moment.');

  const { canvas, paint } = createSetCanvas({ count: slots.length, title, mode, details });
  paint(sprites);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Your browser could not create the image.');
  saveSetFile(blob, title, details ? ' (detailed).png' : '.png');
}
