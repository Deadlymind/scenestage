// Draws the sheet that goes around a product: words set in type, or a picture.
import type { Label, Product } from "./set";
import type { Sheet } from "./sheet";

export type Fonts = { display: string; text: string };
type Pen = CanvasRenderingContext2D;
type Picture = CanvasImageSource & { width: number; height: number };

/** Points per millimetre, as fine as fits into one texture. */
export const density = (sheet: Pick<Sheet, "width" | "height">, most = 2048): number => Math.min(most / sheet.width, most / sheet.height, 12);

const fromRight = /[\u0590-\u08ff\ufb1d-\ufefc]/;

/** Breaks words into this many lines of about the same length. */
export function lines(words: readonly string[], count: number, wide: (text: string) => number): string[] {
  if (count >= words.length) return [...words];
  const widths = words.map(wide);
  const space = wide(" ");
  // The shortest possible longest line, found by trying all breaks.
  const best = (from: number, left: number): { size: number; cuts: number[] } => {
    const rest = widths.slice(from).reduce((sum, width) => sum + width, 0) + space * (words.length - from - 1);
    if (left === 1) return { size: rest, cuts: [words.length] };
    let found = { size: Number.POSITIVE_INFINITY, cuts: [words.length] };
    let run = -space;
    for (let to = from + 1; to <= words.length - left + 1; to++) {
      run += widths[to - 1] + space;
      const next = best(to, left - 1);
      const size = Math.max(run, next.size);
      if (size < found.size) found = { size, cuts: [to, ...next.cuts] };
    }
    return found;
  };
  let start = 0;
  return best(0, count).cuts.map((end) => {
    const line = words.slice(start, end).join(" ");
    start = end;
    return line;
  });
}

/** The largest type that fills a room with these words, and how they break. */
export function fill(text: string, width: number, height: number, leading: number, wide: (text: string) => number): { size: number; rows: string[] } {
  const words = text.trim().split(/\s+/).filter(Boolean).slice(0, 12);
  if (!words.length) return { size: 0, rows: [] };
  let best = { size: 0, rows: [text] };
  for (let count = 1; count <= Math.min(words.length, 5); count++) {
    const rows = lines(words, count, wide);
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
    else rows.push(word);
  }
  return rows;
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

function write(pen: Pen, rows: readonly string[], x: number, y: number, step: number, right: boolean): void {
  pen.textAlign = right ? "right" : "left";
  pen.direction = right ? "rtl" : "ltr";
  rows.forEach((row, at) => {
    pen.fillText(row, x, y + at * step);
  });
}

function stack(pen: Pen, label: Label, fonts: Fonts, width: number, height: number): void {
  const edge = Math.max(3, Math.min(width, height) * 0.085);
  const room = width - edge * 2;
  const wide = scaled(pen, heading.weight, fonts.display, heading.tight);
  const step = stepOf(label.title);
  const { size, rows } = fill(label.title, room, height * (label.line ? 0.56 : 0.8), step, wide);
  type(pen, heading.weight, size, fonts.display, heading.tight);
  const right = fromRight.test(label.title);
  // Capitals are about 0.7 of the type size high.
  write(pen, rows, right ? width - edge : edge, edge + size * 0.71, size * step, right);
  if (!label.line) return;
  const fine = Math.min(Math.max(width * 0.066, 2.6), 8);
  const measure = type(pen, small.weight, fine, fonts.text);
  const dot = Math.min(width * 0.085, height * 0.07);
  const sentence = wrap(label.line, room - dot * 3, measure);
  const other = fromRight.test(label.line);
  write(pen, sentence, other ? width - edge : edge, height - edge - (sentence.length - 1) * fine * small.leading, fine * small.leading, other);
  pen.beginPath();
  pen.arc(other ? edge + dot : width - edge - dot, height - edge - dot, dot, 0, Math.PI * 2);
  pen.fill();
}

function tower(pen: Pen, label: Label, fonts: Fonts, width: number, height: number): void {
  const edge = Math.max(3, Math.min(width, height) * 0.075);
  const wide = scaled(pen, heading.weight, fonts.display, heading.tight);
  const share = label.line ? 0.7 : 0.86;
  const step = stepOf(label.title);
  const { size, rows } = fill(label.title, height - edge * 2, (width - edge * 2) * share, step, wide);
  pen.save();
  // Turned to read from the bottom to the top.
  pen.translate(0, height);
  pen.rotate(-Math.PI / 2);
  type(pen, heading.weight, size, fonts.display, heading.tight);
  const right = fromRight.test(label.title);
  const tall = size * 0.71 + (rows.length - 1) * size * step;
  const fine = Math.min(Math.max(width * 0.072, 2.6), 8);
  const block = tall + (label.line ? fine * 1.9 : 0);
  const top = (width - block) / 2;
  write(pen, rows, right ? height - edge : edge, top + size * 0.71, size * step, right);
  if (label.line) {
    const measure = type(pen, small.weight, fine, fonts.text);
    const other = fromRight.test(label.line);
    const sentence = wrap(label.line, height - edge * 2, measure).slice(0, 2);
    write(pen, sentence, other ? height - edge : edge, top + tall + fine * 1.75, fine * small.leading, other);
  }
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
  type(pen, heading.weight, size, fonts.display, heading.tight);
  pen.textAlign = "center";
  pen.direction = fromRight.test(label.title) ? "rtl" : "ltr";
  const tall = size * 0.71 + (rows.length - 1) * size * step;
  const fine = below ? Math.min(Math.max(width * 0.072, 2.6), 9) : Math.max(radius * 0.13, 2.2);
  pen.fillStyle = ground;
  const top = y - (tall + (inside ? fine * 2 : 0)) / 2;
  rows.forEach((row, at) => {
    pen.fillText(row, x, top + size * 0.71 + at * size * step);
  });
  if (!label.line) return;
  const measure = type(pen, small.weight, fine, fonts.text);
  pen.direction = fromRight.test(label.line) ? "rtl" : "ltr";
  if (below) pen.fillStyle = label.ink;
  const sentence = wrap(label.line, below ? width * 0.8 : radius * 1.3, measure).slice(0, 4);
  const from = below ? y + radius + (height - y - radius) / 2 - ((sentence.length - 1) * fine * small.leading) / 2 : top + tall + fine * 1.9;
  sentence.forEach((row, at) => {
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
