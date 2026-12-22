// Small tools that turn drawings into solid shapes. Everything is in
// millimetres here; the stage makes it smaller.
import { BufferAttribute, BufferGeometry, Shape, ShapeUtils, Vector2 } from "three";

export type Point = readonly [number, number];
type Uv = (x: number, y: number, z: number) => readonly [number, number];

class Mesh {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly uv: number[] = [];
  readonly index: number[] = [];
  add(p: readonly [number, number, number], n: readonly [number, number, number], uv: readonly [number, number] = [0, 0]): number {
    this.position.push(...p);
    const size = Math.hypot(...n) || 1;
    this.normal.push(n[0] / size, n[1] / size, n[2] / size);
    this.uv.push(...uv);
    return this.position.length / 3 - 1;
  }
  geometry(): BufferGeometry {
    const made = new BufferGeometry();
    made.setAttribute("position", new BufferAttribute(new Float32Array(this.position), 3));
    made.setAttribute("normal", new BufferAttribute(new Float32Array(this.normal), 3));
    made.setAttribute("uv", new BufferAttribute(new Float32Array(this.uv), 2));
    made.setIndex(this.index);
    return made;
  }
}

/** A smooth curve through a drawing: from a to d, pulled towards b and c. */
export function curve(a: Point, b: Point, c: Point, d: Point, steps = 14): Point[] {
  return Array.from({ length: steps + 1 }, (_, step) => {
    const t = step / steps;
    const s = 1 - t;
    const w = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
    return [a[0] * w[0] + b[0] * w[1] + c[0] * w[2] + d[0] * w[3], a[1] * w[0] + b[1] * w[1] + c[1] * w[2] + d[1] * w[3]] as const;
  });
}

/** A part of a circle, angles in degrees, counted from the right and upwards. */
export function arc(x: number, y: number, radius: number, from: number, to: number, steps = 8): Point[] {
  return Array.from({ length: steps + 1 }, (_, step) => {
    const angle = ((from + ((to - from) * step) / steps) * Math.PI) / 180;
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)] as const;
  });
}

/**
 * Turns drawings of the outline, from the bottom to the top, around the upright
 * axis. Every run is smooth in itself; where two runs meet there is an edge.
 * The picture goes once around with its middle at the front.
 */
export function lathe(runs: readonly (readonly Point[])[], round = 128, ribs?: { count: number; depth: number }): BufferGeometry {
  const mesh = new Mesh();
  const lengths = runs.map((run) => run.slice(1).reduce((sum, point, at) => sum + Math.hypot(point[0] - run[at][0], point[1] - run[at][1]), 0));
  const total = lengths.reduce((sum, length) => sum + length, 0) || 1;
  let before = 0;
  runs.forEach((run, which) => {
    const first = mesh.position.length / 3;
    let along = before;
    run.forEach(([radius, height], at) => {
      if (at) along += Math.hypot(radius - run[at - 1][0], height - run[at - 1][1]);
      const [r0, y0] = run[Math.max(0, at - 1)];
      const [r1, y1] = run[Math.min(run.length - 1, at + 1)];
      const slope = Math.hypot(r1 - r0, y1 - y0) || 1;
      const outwards = (y1 - y0) / slope;
      const upwards = -(r1 - r0) / slope;
      for (let step = 0; step <= round; step++) {
        const turn = (step / round - 0.5) * Math.PI * 2;
        const rib = ribs ? ribs.depth * (Math.cos(turn * ribs.count) * 0.5 - 0.5) * Math.abs(outwards) : 0;
        const twist = ribs ? (ribs.depth * ribs.count * 0.5 * Math.sin(turn * ribs.count) * Math.abs(outwards)) / Math.max(1, radius) : 0;
        const r = Math.max(0, radius + rib);
        const [s, c] = [Math.sin(turn), Math.cos(turn)];
        mesh.add([r * s, height, r * c], [outwards * s + twist * c, upwards, outwards * c - twist * s], [step / round, along / total]);
      }
    });
    for (let at = 0; at < run.length - 1; at++) {
      for (let step = 0; step < round; step++) {
        const a = first + at * (round + 1) + step;
        const b = a + 1;
        const d = a + round + 1;
        const c = d + 1;
        if (run[at][0] > 0.001) mesh.index.push(a, b, c);
        if (run[at + 1][0] > 0.001) mesh.index.push(a, c, d);
      }
    }
    before += lengths[which];
  });
  return mesh.geometry();
}

/** The six sides of a box: right, left, top, bottom, front, back. */
export type Side = 0 | 1 | 2 | 3 | 4 | 5;
const sides: readonly { n: readonly [number, number, number]; x: readonly [number, number, number]; y: readonly [number, number, number] }[] = [
  { n: [1, 0, 0], x: [0, 0, -1], y: [0, 1, 0] },
  { n: [-1, 0, 0], x: [0, 0, 1], y: [0, 1, 0] },
  { n: [0, 1, 0], x: [1, 0, 0], y: [0, 0, -1] },
  { n: [0, -1, 0], x: [1, 0, 0], y: [0, 0, 1] },
  { n: [0, 0, 1], x: [1, 0, 0], y: [0, 1, 0] },
  { n: [0, 0, -1], x: [-1, 0, 0], y: [0, 1, 0] },
];

/** A box with softly rounded edges around the origin, whole or only some of its sides. */
export function box(width: number, height: number, depth: number, edge: number, only: readonly Side[] = [0, 1, 2, 3, 4, 5], uv?: (side: Side) => Uv, smooth = 5): BufferGeometry {
  const mesh = new Mesh();
  const size = [width / 2, height / 2, depth / 2] as const;
  const r = Math.min(edge, ...size);
  // Columns of points: the left rounding, then the right one. The flat part lies between them.
  const steps = Array.from({ length: smooth + 1 }, (_, at) => -45 + (45 * at) / smooth);
  const lines = [...steps.map((angle) => ({ angle, side: -1 })), ...steps.map((angle) => ({ angle: angle + 45, side: 1 }))];
  for (const which of only) {
    const { n, x, y } = sides[which];
    const map = uv?.(which);
    const first = mesh.position.length / 3;
    const half = (axis: readonly [number, number, number]) => Math.abs(axis[0]) * size[0] + Math.abs(axis[1]) * size[1] + Math.abs(axis[2]) * size[2];
    const [hx, hy, hn] = [half(x) - r, half(y) - r, half(n) - r];
    for (const row of lines)
      for (const column of lines) {
        const u = Math.tan((column.angle * Math.PI) / 180);
        const v = Math.tan((row.angle * Math.PI) / 180);
        const long = Math.hypot(u, v, 1);
        const way = [0, 1, 2].map((axis) => (n[axis] + x[axis] * u + y[axis] * v) / long) as [number, number, number];
        const at = [0, 1, 2].map((axis) => n[axis] * hn + x[axis] * hx * column.side + y[axis] * hy * row.side + way[axis] * r) as [number, number, number];
        mesh.add(at, way, map ? map(...at) : [0.5, 0.5]);
      }
    const wide = lines.length;
    for (let row = 0; row < wide - 1; row++)
      for (let column = 0; column < wide - 1; column++) {
        const a = first + row * wide + column;
        mesh.index.push(a, a + 1, a + wide + 1, a, a + wide + 1, a + wide);
      }
  }
  return mesh.geometry();
}

/** The edge of a rounded rectangle around the origin, counter-clockwise, each point with the way out. */
export function outline(width: number, height: number, radius: number, smooth = 14): { at: Point; out: Point }[] {
  const r = Math.min(radius, width / 2, height / 2);
  const corners = [
    [width / 2 - r, height / 2 - r, 0],
    [-width / 2 + r, height / 2 - r, 90],
    [-width / 2 + r, -height / 2 + r, 180],
    [width / 2 - r, -height / 2 + r, 270],
  ];
  return corners.flatMap(([x, y, from]) =>
    Array.from({ length: smooth + 1 }, (_, step) => {
      const angle = ((from + (90 * step) / smooth) * Math.PI) / 180;
      const out: Point = [Math.cos(angle), Math.sin(angle)];
      return { at: [x + out[0] * r, y + out[1] * r] as const, out };
    }),
  );
}

/** A flat plate that faces the front, or the back when `turned`. The picture covers it once. */
export function plate(width: number, height: number, radius: number, z: number, turned = false): BufferGeometry {
  const mesh = new Mesh();
  const n = turned ? -1 : 1;
  const middle = mesh.add([0, 0, z], [0, 0, n], [0.5, 0.5]);
  const edge = outline(width, height, radius);
  for (const { at } of edge) mesh.add([at[0], at[1], z], [0, 0, n], [0.5 + (n * at[0]) / width, 0.5 + at[1] / height]);
  edge.forEach((_, at) => {
    const here = middle + 1 + at;
    const next = middle + 1 + ((at + 1) % edge.length);
    mesh.index.push(...(turned ? [middle, next, here] : [middle, here, next]));
  });
  return mesh.geometry();
}

/** The band around a plate. The profile goes from the front to the back as [way in, depth]. */
export function rim(width: number, height: number, radius: number, runs: readonly (readonly Point[])[]): BufferGeometry {
  const mesh = new Mesh();
  const edge = outline(width, height, radius);
  for (const run of runs) {
    const first = mesh.position.length / 3;
    run.forEach(([inwards, z], at) => {
      const [i0, z0] = run[Math.max(0, at - 1)];
      const [i1, z1] = run[Math.min(run.length - 1, at + 1)];
      const slope = Math.hypot(i1 - i0, z1 - z0) || 1;
      const outwards = -(z1 - z0) / slope;
      const forwards = -(i1 - i0) / slope;
      for (const { at: point, out } of [...edge, edge[0]]) mesh.add([point[0] - out[0] * inwards, point[1] - out[1] * inwards, z], [out[0] * outwards, out[1] * outwards, forwards]);
    });
    const wide = edge.length + 1;
    for (let at = 0; at < run.length - 1; at++)
      for (let step = 0; step < edge.length; step++) {
        const a = first + at * wide + step;
        const d = a + wide;
        mesh.index.push(a, d, d + 1, a, d + 1, a + 1);
      }
  }
  return mesh.geometry();
}

/** A flat shape cut out of a sheet, lying on its back with softened edges. */
export function cutOut(edge: readonly Point[], holes: readonly (readonly Point[])[], thickness: number): BufferGeometry {
  const mesh = new Mesh();
  const shape = new Shape(edge.map(([x, y]) => new Vector2(x, y)));
  const outer = shape.getPoints(1);
  const inner = holes.map((hole) => hole.map(([x, y]) => new Vector2(x, y)));
  if (ShapeUtils.isClockWise(outer)) outer.reverse();
  for (const hole of inner) if (!ShapeUtils.isClockWise(hole)) hole.reverse();
  const faces = ShapeUtils.triangulateShape(outer, inner);
  const all = [...outer, ...inner.flat()];
  for (const [up, y] of [
    [1, thickness],
    [-1, 0],
  ]) {
    const first = mesh.position.length / 3;
    // Lying down, the drawing's "up" points away from the camera.
    for (const point of all) mesh.add([point.x, y, -point.y], [0, up, 0]);
    for (const [a, b, c] of faces) mesh.index.push(...(up > 0 ? [first + a, first + b, first + c] : [first + a, first + c, first + b]));
  }
  for (const ring of [outer, ...inner])
    ring.forEach((point, at) => {
      const next = ring[(at + 1) % ring.length];
      const out = [next.y - point.y, 0, next.x - point.x] as [number, number, number];
      const a = mesh.add([point.x, 0, -point.y], out);
      mesh.add([next.x, 0, -next.y], out);
      mesh.add([next.x, thickness, -next.y], out);
      mesh.add([point.x, thickness, -point.y], out);
      mesh.index.push(a, a + 1, a + 2, a, a + 2, a + 3);
    });
  return mesh.geometry();
}
