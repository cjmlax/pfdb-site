import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { LOOP_FRAME_MS, setLoopSeconds, type FrogLook } from './frogArt';
import { createFrogRenderer } from './frogRenderer';
import { createSetCanvas, saveSetFile, type SetDetails, type SetImageMode } from './setImage';

// Draws a Set Builder set with animated frogs to a looping GIF and downloads it.

// Changes too small to see are left out of a frame, to save space.
const MIN_CHANGE = 4;

// The first frame's palette and pixels. The background's flat colors are kept
// exactly, so they match the PNG and don't drift into bands; everything else
// shares the rest of the palette.
function firstFrame(data: Uint8ClampedArray, flat: number[][]) {
  const colors = new Uint32Array(data.buffer); // one ABGR number per pixel
  const exact = new Map(flat.map(([r, g, b], i) => [((255 << 24) | (b << 16) | (g << 8) | r) >>> 0, i]));
  const rest = new Uint8ClampedArray(colors.filter(c => !exact.has(c)).buffer);
  const restPalette = quantize(rest, 256 - flat.length);
  const restIndex = applyPalette(rest, restPalette);
  let k = 0;
  const index = new Uint8Array(colors.length);
  colors.forEach((c, i) => { index[i] = exact.get(c) ?? flat.length + restIndex[k++]; });
  return { index, palette: [...flat, ...restPalette] };
}

// Lets the page respond between frames. Timers would do, but browsers slow them
// to one a second in background tabs, which would stall the download.
function nextTask(): Promise<void> {
  return new Promise(resolve => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => { port1.close(); resolve(); };
    port2.postMessage(null);
  });
}

export async function downloadSetGif({ looks, title, mode, details, onProgress }: {
  looks: (FrogLook | null)[]; // in order; null leaves a gap, as on the page
  title: string;
  mode:  SetImageMode;
  details?: SetDetails;
  onProgress: (fraction: number) => void;
}): Promise<void> {
  const seconds = setLoopSeconds(looks);
  if (!seconds) throw new Error('This set has no animated frogs.');

  const frogs = await Promise.all(looks.map(async look => {
    if (!look) return null;
    const canvas = document.createElement('canvas');
    return { canvas, renderer: await createFrogRenderer(canvas, look, { loop: true }) };
  }));
  const sprites = frogs.map(f => f?.canvas ?? null);
  const { canvas, ctx, flat, paint } = createSetCanvas({ count: looks.length, title, mode, details, readBack: true });
  const { width, height } = canvas;

  const gif = GIFEncoder();
  const frames = Math.round((seconds * 1000) / LOOP_FRAME_MS);
  const shown = new Uint8ClampedArray(width * height * 4); // the picture as of the last frame

  for (let n = 0; n < frames; n++) {
    for (const f of frogs) if (f && (n === 0 || f.renderer.animated)) f.renderer.draw((n * LOOP_FRAME_MS) / 1000);
    paint(sprites);
    const { data } = ctx.getImageData(0, 0, width, height);

    if (n === 0) {
      const { index, palette } = firstFrame(data, flat);
      gif.writeFrame(index, width, height, { palette, delay: LOOP_FRAME_MS, repeat: 0 });
      shown.set(data);
    } else {
      // Later frames hold only the pixels that changed, so all their colors go
      // to those; the rest are transparent and keep showing the frame before.
      const changed: number[] = [];
      for (let i = 0; i < data.length; i += 4) {
        if (Math.abs(data[i] - shown[i]) >= MIN_CHANGE
          || Math.abs(data[i + 1] - shown[i + 1]) >= MIN_CHANGE
          || Math.abs(data[i + 2] - shown[i + 2]) >= MIN_CHANGE) changed.push(i);
      }
      const pixels = new Uint8ClampedArray(changed.length * 4);
      changed.forEach((i, k) => {
        const px = data.subarray(i, i + 4);
        pixels.set(px, k * 4);
        shown.set(px, i);
      });
      const palette = changed.length ? quantize(pixels, 255) : [];
      const colors = changed.length ? applyPalette(pixels, palette) : new Uint8Array();
      const clear = palette.length;
      const index = new Uint8Array(width * height).fill(clear);
      changed.forEach((i, k) => { index[i / 4] = colors[k]; });
      gif.writeFrame(index, width, height, {
        palette: [...palette, flat[0]], delay: LOOP_FRAME_MS, transparent: true, transparentIndex: clear, dispose: 1,
      });
    }

    onProgress((n + 1) / frames);
    await nextTask();
  }

  gif.finish();
  saveSetFile(new Blob([gif.bytes()], { type: 'image/gif' }), title, details ? ' (detailed).gif' : '.gif');
}
