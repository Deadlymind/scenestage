// Draws the sheet that goes around a product: words set in type, or a picture.
import type { Label, Product } from "./set";
import type { Sheet } from "./sheet";

export type Fonts = { display: string; text: string };
type Pen = CanvasRenderingContext2D;
type Picture = CanvasImageSource & { width: number; height: number };

/** Points per millimetre, as fine as fits into one texture. */
const density = (sheet: Pick<Sheet, "width" | "height">, most = 2048): number => Math.min(most / sheet.width, most / sheet.height, 12);

const fromRight = /[\u0590-\u08ff\ufb1d-\ufefc]/;
/** Thai, Lao, Burmese, Khmer, Japanese and Chinese are written without spaces between the words. */
const unspaced = /[\u0e00-\u0eff\u1000-\u109f\u1780-\u17ff\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/;

/** The parts of a text without spaces, between which a line may end. */
function pieces(text: string): string[] {
  if (typeof Intl.Segmenter === "undefined") return [...text];
  const found: string[] = [];
  for (const { segment, isWordLike } of new Intl.Segmenter(undefined, { granularity: "word" }).segment(text)) {
    // A full stop stays with the word before it.
    if (isWordLike || !found.length) found.push(segment);
    else found[found.length - 1] += segment;
  }
  return found;
}

/** Breaks words into this many lines of about the same length. */
export function lines(words: readonly string[], count: number, wide: (text: string) => number, gap = " "): string[] {
  if (count >= words.length) return [...words];
  const widths = words.map(wide);
  const space = gap ? wide(gap) : 0;
  type Found = { size: number; cuts: readonly number[] };
  const known = new Map<number, Found>();
  // The shortest possible longest line, found by trying all breaks.
  const best = (from: number, left: number): Found => {
    const key = from * count + left;
    let found = known.get(key);
    if (found) return found;
    if (left === 1) found = { size: widths.slice(from).reduce((sum, width) => sum + width, 0) + space * (words.length - from - 1), cuts: [words.length] };
    else {
      found = { size: Number.POSITIVE_INFINITY, cuts: [words.length] };
      let run = -space;
      for (let to = from + 1; to <= words.length - left + 1; to++) {
        run += widths[to - 1] + space;
        const next = best(to, left - 1);
        const size = Math.max(run, next.size);
        if (size < found.size) found = { size, cuts: [to, ...next.cuts] };
      }
    }
    known.set(key, found);
    return found;
  };
  let start = 0;
  return best(0, count).cuts.map((end) => {
    const line = words.slice(start, end).join(gap);
    start = end;
    return line;
  });
}

/** The largest type that fills a room with these words, and how they break. */
export function fill(text: string, width: number, height: number, leading: number, wide: (text: string) => number): { size: number; rows: string[] } {
  const spaced = text.trim().split(/\s+/).filter(Boolean);
  if (!spaced.length) return { size: 0, rows: [] };
  const [words, gap] = spaced.length === 1 && unspaced.test(text) ? [pieces(spaced[0]), ""] : [spaced, " "];
  let best = { size: 0, rows: [text] };
  for (let count = 1; count <= Math.min(words.length, 5); count++) {
    const rows = lines(words, count, wide, gap);
    const longest = Math.max(...rows.map(wide), 0.01);
    const size = Math.min(width / longest, height / (count * leading));
    if (size > best.size) best = { size, rows };
  }
  return best;
}

/** Breaks a sentence so that no line is longer than the room. */
export function wrap(text: string, width: number, wide: (text: string) => number): string[] {
  const rows: string[] = [];
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    const last = rows.at(-1);
    if (last !== undefined && wide(`${last} ${word}`) <= width) rows[rows.length - 1] = `${last} ${word}`;
    else if (wide(word) <= width) rows.push(word);
    else {
      // Longer than a whole line: a web address, or a sentence that is written without spaces.
      let row = "";
      for (const piece of pieces(word)) {
        if (row && wide(row + piece) > width) {
          rows.push(row);
          row = piece;
        } else row += piece;
      }
      rows.push(row);
    }
  }
  return rows;
}

/** Breaks a sentence into a room. It is set smaller when it needs more lines than fit, so that it never runs into the name above it. */
export function settle(text: string, width: number, height: number, size: number, wide: (text: string) => number): { size: number; rows: string[] } {
  let now = size;
  let rows = wrap(text, width / now, wide);
  while (now > smallest && (rows.length * now * small.leading > height || rows.some((row) => wide(row) * now > width))) {
    now *= 0.94;
    rows = wrap(text, width / now, wide);
  }
  return { size: now, rows };
}

function type(pen: Pen, weight: number, size: number, family: string, tight = 0): (text: string) => number {
  pen.font = `${weight} ${size}px ${family}`;
  if ("letterSpacing" in pen) pen.letterSpacing = `${tight * size}px`;
  return (text) => pen.measureText(text).width;
}
/** Widths for type of size 1. */
const scaled = (pen: Pen, weight: number, family: string, tight: number) => {
  const wide = type(pen, weight, 100, family, tight);
  return (text: string) => wide(text) / 100;
};

const heading = { weight: 800, tight: -0.035 };
/** Lines of a name stand as close as its letters allow: a "g" must not run into the dot of an "i" below it. */
export const stepOf = (text: string): number => (/[^\u0000-\u024f\u2000-\u206f]/.test(text) ? 1.12 : /[gjpqyçşţģķļņ,;]/.test(text) ? 0.97 : 0.84);
const small = { weight: 500, tight: 0, leading: 1.22 };
/** Millimetres below which no printer goes. */
const smallest = 0.8;
/** How far letters reach below their line, in shares of their size. */
const descent = 0.22;
/** The free border of a label: a share of its shorter side, and 3 mm where there is room for that. */
const border = (width: number, height: number, share: number): number => {
  const side = Math.min(width, height);
  return Math.max(Math.min(3, side * 0.14), side * share);
};

function write(pen: Pen, rows: readonly string[], x: number, y: number, step: number, right: boolean): void {
  pen.textAlign = right ? "right" : "left";
  pen.direction = right ? "rtl" : "ltr";
  rows.forEach((row, at) => {
    pen.fillText(row, x, y + at * step);
  });
}

function stack(pen: Pen, label: Label, fonts: Fonts, width: number, height: number): void {
  const edge = border(width, height, 0.085);
  const room = width - edge * 2;
  const wide = scaled(pen, heading.weight, fonts.display, heading.tight);
  const step = stepOf(label.title);
  const { size, rows } = fill(label.title, room, height * (label.line ? 0.56 : 0.8), step, wide);
  type(pen, heading.weight, size, fonts.display, heading.tight);
  const right = fromRight.test(label.title);
  // Capitals are about 0.7 of the type size high.
  write(pen, rows, right ? width - edge : edge, edge + size * 0.71, size * step, right);
  if (!label.line) return;
  const dot = Math.min(width * 0.085, height * 0.07);
  const name = rows.length ? size * (0.71 + (rows.length - 1) * step + descent) : 0;
  const sentence = settle(label.line, room - dot * 3, height - edge * 2 - name, Math.min(Math.max(width * 0.066, 2.6), 8), scaled(pen, small.weight, fonts.text, small.tight));
  type(pen, small.weight, sentence.size, fonts.text, small.tight);
  const other = fromRight.test(label.line);
  const apart = sentence.size * small.leading;
  write(pen, sentence.rows, other ? width - edge : edge, height - edge - (sentence.rows.length - 1) * apart, apart, other);
  pen.beginPath();
  pen.arc(other ? edge + dot : width - edge - dot, height - edge - dot, dot, 0, Math.PI * 2);
  pen.fill();
}

function tower(pen: Pen, label: Label, fonts: Fonts, width: number, height: number): void {
  const edge = border(width, height, 0.075);
  const wide = scaled(pen, heading.weight, fonts.display, heading.tight);
  const share = label.line ? 0.7 : 0.86;
  const step = stepOf(label.title);
  const { size, rows } = fill(label.title, height - edge * 2, (width - edge * 2) * share, step, wide);
  const tall = rows.length ? size * (0.71 + (rows.length - 1) * step) : 0;
  const sentence = settle(label.line, height - edge * 2, width - edge * 2 - tall - size * descent, Math.min(Math.max(width * 0.072, 2.6), 8), scaled(pen, small.weight, fonts.text, small.tight));
  const fine = sentence.size;
  const apart = fine * small.leading;
  const block = tall + (sentence.rows.length ? fine * 1.9 + (sentence.rows.length - 1) * apart : 0);
  const top = (width - block) / 2;
  pen.save();
  // Turned to read from the bottom to the top.
  pen.translate(0, height);
  pen.rotate(-Math.PI / 2);
  type(pen, heading.weight, size, fonts.display, heading.tight);
  const right = fromRight.test(label.title);
  write(pen, rows, right ? height - edge : edge, top + size * 0.71, size * step, right);
  type(pen, small.weight, fine, fonts.text, small.tight);
  const other = fromRight.test(label.line);
  write(pen, sentence.rows, other ? height - edge : edge, top + tall + fine * 1.75, apart, other);
  pen.restore();
}

function disc(pen: Pen, label: Label, fonts: Fonts, width: number, height: number, ground: string): void {
  const below = label.line && height > width * 1.25;
  const radius = Math.min(width * 0.43, height * 0.44);
  const x = width / 2;
  const y = below ? height * 0.44 : height / 2;
  pen.beginPath();
  pen.arc(x, y, radius, 0, Math.PI * 2);
  pen.fill();
  const wide = scaled(pen, heading.weight, fonts.display, heading.tight);
  const inside = label.line && !below;
  const step = stepOf(label.title);
  const { size, rows } = fill(label.title, radius * 1.62, radius * (inside ? 0.72 : 0.95), step, wide);
  const tall = rows.length ? size * (0.71 + (rows.length - 1) * step) : 0;
  const under = height - y - radius;
  const sentence = settle(
    label.line,
    below ? width * 0.8 : radius * 1.3,
    below ? under * 0.8 : radius * 0.66,
    below ? Math.min(Math.max(width * 0.072, 2.6), 9) : Math.max(radius * 0.13, Math.min(2.2, radius * 0.2)),
    scaled(pen, small.weight, fonts.text, small.tight),
  );
  const fine = sentence.size;
  const rest = Math.max(0, sentence.rows.length - 1) * fine * small.leading;
  type(pen, heading.weight, size, fonts.display, heading.tight);
  pen.textAlign = "center";
  pen.direction = fromRight.test(label.title) ? "rtl" : "ltr";
  pen.fillStyle = ground;
  const top = y - (tall + (inside ? fine * 2 + rest : 0)) / 2;
  rows.forEach((row, at) => {
    pen.fillText(row, x, top + size * 0.71 + at * size * step);
  });
  type(pen, small.weight, fine, fonts.text, small.tight);
  pen.direction = fromRight.test(label.line) ? "rtl" : "ltr";
  if (below) pen.fillStyle = label.ink;
  const from = below ? y + radius + (under - rest) / 2 : top + tall + fine * 1.9;
  sentence.rows.forEach((row, at) => {
    pen.fillText(row, x, from + at * fine * small.leading);
  });
}

function picture(pen: Pen, label: Label, image: Picture, sheet: Sheet): void {
  const [left, bottom, width, height] = sheet.front;
  const wide = (width * label.size) / 100;
  const tall = (wide * image.height) / image.width;
  const x = left + width / 2 + (label.x / 100) * width;
  const y = sheet.height - bottom - height / 2 + (label.y / 100) * height;
  // On a round product a wide picture goes on around the back.
  for (const shift of sheet.closed ? [-sheet.width, 0, sheet.width] : [0]) {
    pen.save();
    pen.translate(x + shift, y);
    pen.rotate((label.turn * Math.PI) / 180);
    pen.drawImage(image, -wide / 2, -tall / 2, wide, tall);
    pen.restore();
  }
}

/** Fills the canvas with the sheet of this product. */
export function drawLabel(canvas: HTMLCanvasElement, product: Pick<Product, "label" | "body">, sheet: Sheet, fonts: Fonts, image: Picture | null, most?: number): void {
  const scale = density(sheet, most);
  const [width, height] = [Math.max(1, Math.round(sheet.width * scale)), Math.max(1, Math.round(sheet.height * scale))];
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const pen = canvas.getContext("2d");
  if (!pen) return;
  const { label } = product;
  const ground = sheet.own ? label.paper : product.body;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.fillStyle = ground;
  pen.fillRect(0, 0, width, height);
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  pen.imageSmoothingQuality = "high";
  pen.textBaseline = "alphabetic";
  if (label.art === "picture" && image) picture(pen, label, image, sheet);
  if (label.art === "words") {
    const [left, bottom, wide, tall] = sheet.front;
    pen.save();
    pen.translate(left, sheet.height - bottom - tall);
    pen.fillStyle = label.ink;
    if (label.layout === "tower") tower(pen, label, fonts, wide, tall);
    else if (label.layout === "disc") disc(pen, label, fonts, wide, tall, ground);
    else stack(pen, label, fonts, wide, tall);
    pen.restore();
  }
}

/** A size at which a new picture looks right: once around, or covering the front. */
export function firstSize(sheet: Sheet, image: { width: number; height: number }): number {
  const [, , width, height] = sheet.front;
  const shape = image.width / image.height;
  if (sheet.closed && shape > (sheet.width / sheet.height) * 0.8 && shape > 1.6) return Math.min(400, Math.ceil((sheet.width / width) * 100));
  const cover = Math.max(1, (height * shape) / width);
  return Math.round(Math.min(400, cover * 100));
}

let families: Fonts | null = null;
/** The fonts of the page, ready to be drawn with. */
export async function pageFonts(): Promise<Fonts> {
  if (families) return families;
  const style = getComputedStyle(document.documentElement);
  const read = (name: string) => style.getPropertyValue(name).trim() || "system-ui, sans-serif";
  const found = { display: read("--font-display"), text: read("--font-text") };
  await Promise.all([document.fonts.load(`${heading.weight} 40px ${found.display}`), document.fonts.load(`${small.weight} 20px ${found.text}`)]).catch(() => undefined);
  families = found;
  return found;
}
