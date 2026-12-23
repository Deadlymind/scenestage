/** What lies around the edge of a picture: nothing, a single colour, or the picture itself, as with most photos. */
export type Ground = "clear" | "plain" | "full";

/** Looks at the outermost points of a small copy, given as red, green, blue and alpha. */
export function groundOf(points: ArrayLike<number>, width: number, height: number): Ground {
  const edge: number[] = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (!x || !y || x === width - 1 || y === height - 1) edge.push((y * width + x) * 4);
  const empty = edge.filter((at) => points[at + 3] < 40).length;
  if (empty > edge.length * 0.75) return "clear";
  if (empty) return "full";
  const usual = [0, 1, 2].map((channel) => edge.map((at) => points[at + channel]).sort((a, b) => a - b)[edge.length >> 1]);
  const same = edge.filter((at) => usual.every((value, channel) => Math.abs(points[at + channel] - value) < 10)).length;
  return same > edge.length * 0.92 ? "plain" : "full";
}
