// Lines that outlines are drawn with, in millimetres. Nothing in here needs
// three.js, so that the pages can measure a label without loading it.
export type Point = readonly [number, number];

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

/** How long a line is, along all its bends. */
export const long = (line: readonly Point[]): number => line.slice(1).reduce((sum, [x, y], at) => sum + Math.hypot(x - line[at][0], y - line[at][1]), 0);
