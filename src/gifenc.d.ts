// The parts of gifenc this site uses (the package ships without types).
declare module 'gifenc' {
  export type GifPalette = number[][];

  export interface GifEncoder {
    writeFrame(index: Uint8Array, width: number, height: number, opts: {
      palette: GifPalette;
      delay: number;             // ms, stored in hundredths of a second
      repeat?: number;           // 0 = forever; read from the first frame
      transparent?: boolean;
      transparentIndex?: number;
      dispose?: number;          // 1 = leave this frame in place under the next
    }): void;
    finish(): void;
    bytes(): Uint8Array<ArrayBuffer>;
  }

  export function GIFEncoder(): GifEncoder;
  export function quantize(rgba: Uint8Array | Uint8ClampedArray, maxColors: number): GifPalette;
  export function applyPalette(rgba: Uint8Array | Uint8ClampedArray, palette: GifPalette): Uint8Array;
}
