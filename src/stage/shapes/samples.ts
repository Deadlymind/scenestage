// A camera, a headset and a vase to try the studio with. No label, but a
// colour of your choice for the painted parts.
import { BoxGeometry, type BufferGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from "three";
import { proportions } from "../measure";
import { box as rounded, lathe } from "./geometry";
import type { Point } from "./lines";
import type { Part, Solid, Stuff } from "./products";

type Add = (stuff: Stuff, shape: BufferGeometry, x: number, y: number, z: number) => void;
const face = Math.PI / 2;

function camera(add: Add): void {
  const block = (stuff: Stuff, x: number, y: number, z: number, w: number, h: number, d: number, r: number, turn = 0) => {
    const shape = rounded(w, h, d, r, undefined, undefined, 4);
    if (turn) shape.rotateZ(turn);
    add(stuff, shape, x, y, z);
  };
  const dial = (stuff: Stuff, x: number, y: number, z: number, r: number, h: number, front = false) => {
    const shape = new CylinderGeometry(r, r, h, 72);
    if (front) shape.rotateX(face);
    add(stuff, shape, x, y, z);
  };
  block("chrome", 0, 0.16, 0, 3.35, 0.32, 1.08, 0.12);
  block("paint", 0, 0.91, 0, 3.38, 1.36, 1.11, 0.125);
  block("chrome", 0, 1.78, 0, 3.35, 0.54, 1.08, 0.13);
  block("paint", -1.29, 0.88, 0.52, 0.52, 1.26, 0.26, 0.12);
  block("black", 0.92, 1.79, 0.53, 0.81, 0.32, 0.08, 0.04);
  block("lens", 0.85, 1.79, 0.57, 0.48, 0.22, 0.045, 0.02);
  dial("black", 0.12, 0.98, 0.57, 0.886, 0.16, true);
  dial("chrome", 0.12, 0.98, 0.68, 0.82, 0.1, true);
  dial("leather", 0.12, 0.98, 0.89, 0.77, 0.37, true);
  for (let i = 0; i < 68; i++) {
    const a = (i * Math.PI) / 34;
    const rib = new BoxGeometry(0.021, 0.036, 0.285);
    rib.rotateZ(a);
    add("black", rib, 0.12 + 0.77 * Math.cos(a), 0.98 + 0.77 * Math.sin(a), 0.91);
  }
  dial("chrome", 0.12, 0.98, 1.09, 0.756, 0.055, true);
  dial("black", 0.12, 0.98, 1.13, 0.699, 0.07, true);
  dial("leather", 0.12, 0.98, 1.174, 0.55, 0.029, true);
  dial("black", 0.12, 0.98, 1.195, 0.495, 0.035, true);
  const lens = new SphereGeometry(0.43, 48, 28);
  lens.scale(1, 1, 0.3);
  add("lens", lens, 0.12, 0.98, 1.203);
  for (const [size, z] of [
    [0.68, 1.162],
    [0.465, 1.211],
    [0.602, 1.169],
  ])
    add("chrome", new TorusGeometry(size, 0.008, 8, 64), 0.12, 0.98, z);
  dial("leather", -1.06, 2.09, 0, 0.28, 0.1);
  dial("chrome", -1.06, 2.145, 0, 0.267, 0.07);
  dial("signal", -1.06, 2.195, 0, 0.19, 0.05);
  for (const x of [0.55, 1.14]) {
    dial("leather", x, 2.1, 0, 0.237, 0.16);
    dial("chrome", x, 2.19, 0, 0.245, 0.055);
    block("black", x, 2.218, 0.11, 0.016, 0.01, 0.13, 0.004);
  }
  dial("chrome", -0.7, 1.23, 0.58, 0.097, 0.05, true);
  dial("signal", -0.7, 1.23, 0.63, 0.068, 0.053, true);
  for (let i = 0; i < 4; i++) block("leather", -1.24 + i * 0.088, 1.8, 0.542, 0.042, 0.12 + i * 0.03, 0.035, 0.015);
  block("black", 0, 1, -0.57, 2.38, 1.32, 0.08, 0.04);
  block("lens", 0, 1, -0.62, 2.17, 1.15, 0.03, 0.012);
}

function headset(add: Add): void {
  const band = new TorusGeometry(1.28, 0.083, 18, 84, Math.PI);
  band.scale(1, 1, 1.75);
  add("chrome", band, 0, 1.48, 0);
  const cushion = new TorusGeometry(1.33, 0.141, 18, 76, Math.PI * 0.72);
  cushion.rotateZ(Math.PI * 0.14);
  cushion.scale(1, 1, 1.63);
  add("paint", cushion, 0, 1.48, 0);
  for (const side of [-1, 1]) {
    add("chrome", rounded(0.12, 0.65, 0.18, 0.05), side * 1.28, 1.25, 0);
    for (const [stuff, x, r, w] of [
      ["leather", 1.27, 0.72, 0.23],
      ["paint", 1.42, 0.696, 0.22],
      ["chrome", 1.55, 0.495, 0.06],
      ["paint", 1.59, 0.42, 0.06],
      ["black", 1.02, 0.65, 0.31],
    ] as const) {
      const cup = new CylinderGeometry(r, r, w, 72);
      cup.rotateZ(face);
      cup.scale(1, 1, 0.87);
      add(stuff, cup, side * x, 0.72, 0);
    }
    const pad = new TorusGeometry(0.515, 0.19, 24, 64);
    pad.scale(0.86, 1, 1);
    pad.rotateY(face);
    add("leather", pad, 0.9 * side, 0.72, 0);
  }
}

function vase(add: Add): void {
  const outside: Point[] = [[0.67, 0], [0.75, 0.02], [0.79, 0.07], [0.8, 0.17]];
  const wall: Point[] = [[0.8, 0.17], [0.72, 0.8], [0.64, 1.45], [0.61, 1.6], [0.55, 1.75], [0.46, 1.85], [0.37, 1.92], [0.334, 2.02], [0.33, 2.2], [0.335, 2.34], [0.36, 2.42], [0.38, 2.46]];
  const lip: Point[] = [[0.38, 2.46], [0.372, 2.495], [0.345, 2.505], [0.32, 2.49], [0.3, 2.44], [0.29, 2.35], [0.29, 1.95], [0.36, 1.85]];
  add("paint", lathe([[[0, 0], [0.67, 0]], outside, wall, lip]), 0, 0, 0);
  for (let i = 0; i < 22; i++) {
    const y = 0.22 + i * 0.05;
    const ring = new TorusGeometry(0.8 - (y - 0.17) * 0.125, 0.017, 8, 96);
    ring.rotateX(face);
    add("ivory", ring, 0, y, 0);
  }
}

const sources = { camera, headset, vase } as const;

export function sample(kind: keyof typeof sources, longest: number): Solid {
  const size = proportions[kind];
  const scale = longest / Math.max(...size);
  const parts: Part[] = [];
  sources[kind]((stuff, shape, x, y, z) => {
    shape.translate(x, y, z);
    shape.scale(scale, scale, scale);
    parts.push({ stuff, shape });
  });
  return { parts, sheet: null };
}
