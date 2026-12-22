// The light on the set, worked out without a graphics card: how lamps stand,
// how bright they make the paper and what the products see around them. The
// shaders in studio.glsl.ts use the same formulas and the same numbers.
import { type Bounds, cross, dot, length, minus, normal, plus, unit, type Vec } from "./framing";
import { clamp, type Lamp, type StageSet } from "./set";

export type Rgb = readonly [number, number, number];

const toLinear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const toScreen = (value: number) => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);

/** "#rrggbb" as amounts of light. */
export const linear = (hex: string): Rgb => {
  const value = Number.parseInt(hex.slice(1), 16);
  return [toLinear(((value >> 16) & 255) / 255), toLinear(((value >> 8) & 255) / 255), toLinear((value & 255) / 255)];
};
export const hex = (rgb: Rgb): string => `#${rgb.map((value) => Math.round(clamp(toScreen(clamp(value, 0, 1)), 0, 1) * 255).toString(16).padStart(2, "0")).join("")}`;
export const mix = (a: Rgb, b: Rgb, share: number): Rgb => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share];
const times = (a: Rgb, by: number): Rgb => [a[0] * by, a[1] * by, a[2] * by];
const filter = (a: Rgb, b: Rgb): Rgb => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const add = (a: Rgb, b: Rgb): Rgb => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** The colour of a glowing body, after Planck and the usual approximation of the eye. */
function glow(kelvin: number): Rgb {
  const t = kelvin / 100;
  const red = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592;
  const green = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492;
  const blue = t >= 66 ? 255 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [toLinear(clamp(red, 0, 255) / 255), toLinear(clamp(green, 0, 255) / 255), toLinear(clamp(blue, 0, 255) / 255)];
}

/** What the camera multiplies each colour with, so that light of this warmth comes out white. */
export function balance(kelvin: number, exposure = 0): Rgb {
  const here = glow(kelvin);
  const noon = glow(6500);
  const gains: Rgb = [noon[0] / here[0], noon[1] / here[1], noon[2] / here[2]];
  // Green carries most of the brightness, so it stays as it is.
  return times(gains, 2 ** exposure / gains[1]);
}

/** The colour of a gel as light: as strong as white light, only coloured. */
export function gel(colour: string): Rgb {
  const light = linear(colour);
  return times(light, 1 / Math.max(light[0], light[1], light[2], 0.02));
}

export type Beam = {
  at: Vec;
  /** The way the lamp shines. */
  face: Vec;
  /** The sides of the lamp. */
  x: Vec;
  y: Vec;
  halfX: number;
  halfY: number;
  round: boolean;
  colour: Rgb;
  /** Light on a sheet facing the lamp at the middle of the set. 1 shows its true colour. */
  power: number;
  /** Squared distance at which `power` is measured. */
  square: number;
  /** Cosines of the edge of the beam: outside dark, inside full. */
  outer: number;
  inner: number;
  /** Brightness of the lamp itself, seen in a mirror. */
  bright: number;
};

/** The point all lamps look at. */
export const aim = (bounds: Bounds): Vec => [0, bounds.height * 0.45, 0];
export const lampSides = (lamp: Pick<Lamp, "shape" | "size">): { x: number; y: number; round: boolean } => {
  const half = lamp.size / 2 / unit;
  if (lamp.shape === "softbox") return { x: half, y: half * 0.74, round: false };
  if (lamp.shape === "strip") return { x: half * 0.2, y: half, round: false };
  return { x: half, y: half, round: true };
};

export function beam(lamp: Lamp, bounds: Bounds): Beam {
  const angle = (lamp.angle * Math.PI) / 180;
  const height = (lamp.height * Math.PI) / 180;
  const far = lamp.distance / unit;
  const middle = aim(bounds);
  const at = plus(middle, [Math.sin(angle) * Math.cos(height), Math.sin(height), Math.cos(angle) * Math.cos(height)], far);
  const face = normal(minus(middle, at));
  const x = normal(cross([0, 1, 0], face));
  const sides = lampSides(lamp);
  const half = (lamp.beam / 2) * (Math.PI / 180);
  const power = lamp.on ? lamp.power / 100 : 0;
  const area = sides.round ? Math.PI * sides.x * sides.y : 4 * sides.x * sides.y;
  return {
    at,
    face,
    x,
    y: cross(face, x),
    halfX: sides.x,
    halfY: sides.y,
    round: sides.round,
    colour: gel(lamp.colour),
    power,
    square: far * far,
    outer: Math.cos(half),
    inner: Math.cos(half * (lamp.shape === "spot" ? 0.8 : 0)),
    bright: (power * Math.PI * far * far) / area,
  };
}

const smooth = (low: number, high: number, value: number) => {
  const t = clamp((value - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Light of all lamps on a small sheet of paper, without shadows. */
export function lit(beams: readonly Beam[], point: Vec, facing: Vec): Rgb {
  let sum: Rgb = [0, 0, 0];
  for (const lamp of beams) {
    const to = minus(lamp.at, point);
    const far = length(to);
    const slope = Math.max(0, dot(facing, to) / far);
    const edge = smooth(lamp.outer, lamp.inner, -dot(to, lamp.face) / far);
    sum = add(sum, times(lamp.colour, (lamp.power * lamp.square * slope * edge) / (far * far)));
  }
  return sum;
}

export type Sweep = { start: number; radius: number; wall: number };
/** The paper runs flat under the products, bends and goes up behind them. */
export function sweep(bounds: Bounds): Sweep {
  const start = -(bounds.radius * 1.4 + 4);
  return { start, radius: 5, wall: start - 5 };
}

export type Room = { beams: Beam[]; fill: number; paper: Rgb; behind: Rgb; sweep: Sweep };

/** The colour that the surroundings throw back onto the products. */
export function ground(set: StageSet): Rgb {
  const { backdrop } = set;
  if (backdrop.kind === "paper") return linear(backdrop.paper);
  if (backdrop.kind === "fade") return mix(linear(backdrop.top), linear(backdrop.bottom), 0.65);
  return [0.72, 0.72, 0.72];
}

export function room(set: StageSet, bounds: Bounds): Room {
  const beams = set.lamps.map((lamp) => beam(lamp, bounds));
  const fill = set.fill / 100;
  const place = sweep(bounds);
  const paper = ground(set);
  const onWall = lit(beams, [0, bounds.height * 0.8 + 1, place.wall], [0, 0, 1]);
  const extra = fill * 0.5 + (set.backdrop.kind === "paper" ? set.backdrop.light / 100 : 0.5);
  return { beams, fill, paper, behind: filter(paper, add(onWall, [extra, extra, extra])), sweep: place };
}

/** The light that arrives from one direction of the sky, for the many small shadows of the fill light. */
export function seen({ fill, behind }: Room, [, y, z]: Vec): Rgb {
  const paper = smooth(-0.1, 0.45, -z) * smooth(0.98, 0.6, y);
  const ceiling = fill * (0.7 + 0.45 * y);
  return add(times([1, 1, 1], ceiling * (1 - 0.65 * paper)), times(behind, 0.45 * paper));
}

/** Light on the table in the middle of the set, far from any shadow. */
export function onTable(set: StageSet, bounds: Bounds, point: Vec = [0, 0, 0]): Rgb {
  const here = room(set, bounds);
  let sum = lit(here.beams, point, [0, 1, 0]);
  const steps = 24;
  for (let up = 0; up < steps; up++)
    for (let turn = 0; turn < steps; turn++) {
      const y = (up + 0.5) / steps;
      const r = Math.sqrt(1 - y * y);
      const angle = ((turn + 0.5) / steps) * Math.PI * 2;
      sum = add(sum, times(seen(here, [r * Math.sin(angle), y, r * Math.cos(angle)]), (2 * y) / (steps * steps)));
    }
  return filter(sum, balance(set.camera.kelvin, set.camera.exposure));
}

/** Light on the paper behind the set. */
export function onWall(set: StageSet, bounds: Bounds, x = 0, y = 2.5): Rgb {
  const here = room(set, bounds);
  const lamps = lit(here.beams, [x, y, here.sweep.wall], [0, 0, 1]);
  const extra = here.fill * 0.5 + set.backdrop.light / 100;
  return filter(add(lamps, [extra, extra, extra]), balance(set.camera.kelvin, set.camera.exposure));
}

/** Where a lamp is drawn when the rig itself is in the picture. */
export function headAt(lamp: Pick<Lamp, "angle" | "height">, bounds: Bounds): Vec {
  const angle = (lamp.angle * Math.PI) / 180;
  const height = (lamp.height * Math.PI) / 180;
  const [, middle] = aim(bounds);
  const reach = bounds.radius + 1.15;
  // Lamps that shine from low down still hang above the products.
  return [Math.sin(angle) * reach, Math.max(middle + Math.tan(Math.min(height, 1.25)) * reach * 0.8, bounds.height * 0.86), Math.cos(angle) * reach];
}
