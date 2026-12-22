// What can be ordered from the studio: kinds, sizes and lengths of its files.
import { type Camera, type Format, formats } from "./set";

export const pictureKinds = ["png", "webp", "jpeg"] as const;
export type PictureKind = (typeof pictureKinds)[number];
export const pictureNames: Record<PictureKind, string> = { png: "PNG", webp: "WebP", jpeg: "JPEG" };
export const endings: Record<PictureKind, string> = { png: "png", webp: "webp", jpeg: "jpg" };
export const longSides = [800, 1600, 2400, 3200] as const;
export const longRange = [200, 4096] as const;

export const pageFrames = [12, 24, 36, 72] as const;

export const filmSizes = [480, 720, 1080] as const;
export const filmRates = [24, 30, 60] as const;
export const filmSeconds = [2, 20] as const;
export type FilmOrder = { seconds: number; /** The short side in pixels. */ size: number; rate: (typeof filmRates)[number]; way: 1 | -1 };

const even = (value: number) => Math.round(value / 2) * 2;
/** Films need an even number of pixels in both directions. */
export function filmPixels(format: Format, size: number): { width: number; height: number } {
  const ratio = formats[format];
  return ratio >= 1 ? { width: even(size * ratio), height: even(size) } : { width: even(size), height: even(size / ratio) };
}

/** One kind of picture that a shot list asks for. */
export type Order = { id: string; name: string; format: Format; long: number; kind: PictureKind; clear: boolean };
export type Shooting = { name: string; camera: Camera };
