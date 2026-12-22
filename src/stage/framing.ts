// Where the camera stands and what it sees. The stage counts in units of
// 100 mm. The camera never walks around the set: the products turn on their
// table, so that the paper is always behind them.
import { type Camera, clamp, type Format, formats } from "./set";

export type Vec = readonly [number, number, number];
/** The products as one upright cylinder around the middle of the turntable. */
export type Bounds = { radius: number; height: number };

export const unit = 100;

export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const plus = (a: Vec, b: Vec, by = 1): Vec => [a[0] + b[0] * by, a[1] + b[1] * by, a[2] + b[2] * by];
export const length = (a: Vec): number => Math.hypot(a[0], a[1], a[2]);
export const normal = (a: Vec): Vec => {
  const size = length(a) || 1;
  return [a[0] / size, a[1] / size, a[2] / size];
};
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export type View = {
  eye: Vec;
  right: Vec;
  up: Vec;
  /** From the middle of the products to the camera. */
  back: Vec;
  distance: number;
  /** How far away things are sharp. */
  focus: number;
  /** Radius of the opening of the lens, 0 for sharp everywhere. */
  aperture: number;
  /** Scale and shift of the picture: x on screen is x * sx / depth + ox, from -1 to 1. */
  sx: number;
  sy: number;
  ox: number;
  oy: number;
};

const radians = Math.PI / 180;
/** The share of the picture that the products take at 100 per cent. */
const share = 0.74;

export function view(camera: Camera, bounds: Bounds, aspect = formats[camera.format]): View {
  const tilt = camera.tilt * radians;
  const back: Vec = [0, Math.sin(tilt), Math.cos(tilt)];
  const right: Vec = [1, 0, 0];
  const up: Vec = [0, Math.cos(tilt), -Math.sin(tilt)];
  const middle: Vec = [0, bounds.height / 2, 0];
  // The short side of the frame is 24 mm of film.
  const narrow = 12 / camera.lens;
  const wide = aspect >= 1 ? narrow * aspect : narrow;
  const tall = aspect >= 1 ? narrow : narrow / aspect;
  // The closest distance at which both rims of the cylinder fit.
  let distance = 0.5;
  for (const y of [-bounds.height / 2, bounds.height / 2]) {
    for (let step = 0; step < 36; step++) {
      const turn = (step / 18) * Math.PI;
      const point: Vec = [Math.sin(turn) * bounds.radius, y, Math.cos(turn) * bounds.radius];
      const reach = Math.max(Math.abs(dot(point, right)) / (wide * share), Math.abs(dot(point, up)) / (tall * share));
      distance = Math.max(distance, reach + dot(point, back));
    }
  }
  const zoom = camera.zoom / 100;
  return {
    eye: plus(middle, back, distance),
    right,
    up,
    back,
    distance,
    focus: Math.max(0.3, distance - bounds.radius * 0.55 * Math.cos(tilt) - (bounds.height / 2) * Math.sin(tilt)),
    aperture: camera.stop > 0 ? camera.lens / (2 * camera.stop) / unit : 0,
    sx: zoom / wide,
    sy: zoom / tall,
    ox: camera.x / 50,
    oy: camera.y / 50,
  };
}

export type Place = { x: number; y: number; width: number; height: number };
/** The same view when the photo is only a part of a larger picture, given in shares of it. */
export function within(whole: View, place: Place): View {
  return {
    ...whole,
    sx: whole.sx * place.width,
    sy: whole.sy * place.height,
    ox: whole.ox * place.width + (2 * place.x + place.width - 1),
    oy: whole.oy * place.height - (2 * place.y + place.height - 1),
  };
}

/** Where a point of the set appears: 0 to 1 from the left and from the top. */
export function project(of: View, point: Vec): { x: number; y: number; depth: number } {
  const from = minus(point, of.eye);
  const depth = -dot(from, of.back);
  const safe = Math.max(depth, 0.001);
  return { x: ((dot(from, of.right) * of.sx) / safe + of.ox + 1) / 2, y: (1 - ((dot(from, of.up) * of.sy) / safe + of.oy)) / 2, depth };
}

/** The point of a level plane under a place in the picture, or null when that is sky. */
export function onPlane(of: View, x: number, y: number, level = 0): Vec | null {
  const across = (x * 2 - 1 - of.ox) / of.sx;
  const upward = (1 - y * 2 - of.oy) / of.sy;
  const ray = normal(plus(plus(plus([0, 0, 0], of.back, -1), of.right, across), of.up, upward));
  const far = (level - of.eye[1]) / ray[1];
  return Number.isFinite(far) && far > 0 ? plus(of.eye, ray, far) : null;
}

/** Pixels of a picture whose long side is given. */
export function pixels(format: Format, long: number): { width: number; height: number } {
  const ratio = formats[format];
  return ratio >= 1 ? { width: long, height: Math.round(long / ratio) } : { width: Math.round(long * ratio), height: long };
}

/** The largest place of this shape inside a room, with a margin in pixels. */
export function fitted(width: number, height: number, aspect: number, margin = 0): Place {
  const roomX = Math.max(1, width - margin * 2);
  const roomY = Math.max(1, height - margin * 2);
  const across = Math.min(roomX, roomY * aspect);
  const w = clamp(across / width, 0, 1);
  const h = clamp(across / aspect / height, 0, 1);
  return { x: (1 - w) / 2, y: (1 - h) / 2, width: w, height: h };
}

/** The usual directions to look from. */
export const views = {
  Front: { turn: 0, tilt: 0 },
  "¾ view": { turn: 35, tilt: 24 },
  Side: { turn: 90, tilt: 0 },
  Back: { turn: 180, tilt: 0 },
  Top: { turn: 0, tilt: 90 },
} as const;
