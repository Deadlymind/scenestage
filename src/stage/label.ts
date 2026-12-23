// Draws the sheet that goes around a product: words set in type, or a picture.
import type { Ground } from "./ground";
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
/** The letters of these scripts hang together. Set closer than they were drawn, they run into each other. */
const joined = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\u0900-\u0dff\ufb50-\ufdff\ufe70-\ufeff]/;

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

/** Single letters, each with the marks that belong to it. */
const letters = (text: string): string[] => (typeof Intl.Segmenter === "undefined" ? [...text] : [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map(({ segment }) => segment));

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

/** The largest type that fills a room with these words, and how they break. When one very long word would make it smaller than `least`, that word breaks too, as on a poster. */
export function fill(text: string, width: number, height: number, leading: number, wide: (text: string) => number, least = 0): { size: number; rows: string[] } {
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
  for (let size = height / leading; best.size < least && size > best.size; size *= 0.96) {
    const rows = wrap(text, width / size, wide, true);
    if (rows.length <= 5 && rows.length * leading * size <= height) best = { size, rows };
  }
  return best;
}

/** Breaks a sentence so that no line is longer than the room. A single word that is longer than that stays whole, unless it may be torn. */
export function wrap(text: string, width: number, wide: (text: string) => number, tear = false): string[] {
  const rows: string[] = [];
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    const last = rows.at(-1);
    if (last !== undefined && wide(`${last} ${word}`) <= width) rows[rows.length - 1] = `${last} ${word}`;
    else if (wide(word) <= width) rows.push(word);
    else {
      // Longer than a whole line: a web address, or a sentence that is written without spaces.
      let row = "";
      const add = (part: string) => {
        if (row && wide(row + part) > width) {
          rows.push(row);
          row = part;
        } else row += part;
      };
      for (const piece of pieces(word)) for (const part of tear && wide(piece) > width ? letters(piece) : [piece]) add(part);
      rows.push(row);
    }
  }
  return rows;
}

/** Breaks a sentence into a room. It is set smaller when it needs more lines than fit, so that it never runs into the name above it. */
export function settle(text: string, width: number, height: number, size: number, wide: (text: string) => number): { size: number; rows: string[] } {
  const attempt = (tear: boolean) => {
    let now = size;
    let rows = wrap(text, width / now, wide, tear);
    while (now > smallest && (rows.length * now * small.leading > height || rows.some((row) => wide(row) * now > width))) {
      now *= 0.94;
      rows = wrap(text, width / now, wide, tear);
    }
    return { size: now, rows };
  };
  const whole = attempt(false);
  if (whole.size > size * 0.72) return whole;
  // Somewhat smaller letters are better than a torn word. A hairline is not.
  const torn = attempt(true);
  return torn.size > whole.size * 1.3 ? torn : whole;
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
/** Capitals are about 0.7 of the type size high, and letters like "g" reach 0.22 below their line. */
const capital = 0.71;
const descent = 0.22;
/** Names of which that is true. Other letters are measured: नी, Ấ and É go higher, and many go deeper. */
const plain = /^[\u0020-\u007e\u2010-\u2026]*$/;
/** Lines of a name stand as close as its letters allow: a "g" must not run into the dot of an "i" below it. */
export const stepOf = (text: string): number => (/[^\u0000-\u024f\u2000-\u206f]/.test(text) ? 1.12 : /[gjpqyçşţģķļņ,;]/.test(text) ? 0.97 : 0.84);
const small = { weight: 500, tight: 0, leading: 1.22 };
/** Millimetres below which no printer goes. */
const smallest = 0.8;
/** The free border of a label: a share of its shorter side, and 3 mm where there is room for that. */
const border = (width: number, height: number, share: number): number => {
  const side = Math.min(width, height);
  return Math.max(Math.min(3, side * 0.14), side * share);
};

/** How far letters reach above and below their line, in shares of the type size. */
function reach(pen: Pen, text: string, family: string, tight: number): { up: number; down: number } {
  type(pen, heading.weight, 100, family, tight);
  const { actualBoundingBoxAscent: up = 71, actualBoundingBoxDescent: down = 22 } = pen.measureText(text);
  return { up: up / 100, down: down / 100 };
}

type Name = { size: number; rows: string[]; /** From line to line. */ step: number; /** From the top to the first line, and below the last one. */ up: number; down: number; tight: number };
/** Sets a name as large as its room allows, and no smaller than the small print. */
function named(pen: Pen, text: string, family: string, width: number, height: number, least: number): Name {
  const tight = joined.test(text) ? 0 : heading.tight;
  const wide = scaled(pen, heading.weight, family, tight);
  if (plain.test(text)) {
    const step = stepOf(text);
    return { ...fill(text, width, height, step, wide, least), step, up: capital, down: descent, tight };
  }
  const all = reach(pen, text, family, tight);
  const step = Math.max(stepOf(text), all.up + all.down + 0.02);
  const { size, rows } = fill(text, width, height, step, wide, least);
  const [first, final] = [rows[0] ?? "", rows.at(-1) ?? ""].map((row) => reach(pen, row, family, tight));
  return { size, rows, step, up: Math.max(capital, first.up), down: Math.max(descent, final.down), tight };
}

/** How far a name reaches down where a line of small print of this length runs below it. Beside a "g" the two may stand closer. */
function hang(pen: Pen, { rows, size, down, tight }: Name, family: string, long: number, sameWay: boolean): number {
  const row = rows.at(-1) ?? "";
  if (!sameWay || joined.test(row)) return down;
  type(pen, heading.weight, 100, family, tight);
  let before = "";
  let under = 0;
  for (const letter of letters(row)) {
    if ((pen.measureText(before).width / 100) * size > long) break;
    under = Math.max(under, (pen.measureText(letter).actualBoundingBoxDescent ?? 22) / 100);
    before += letter;
  }
  return under;
}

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
  const print = Math.min(Math.max(width * 0.066, 2.6), 8);
  const { size, rows, step, up, down, tight } = named(pen, label.title, fonts.display, room, height * (label.line ? 0.56 : 0.8), print);
  type(pen, heading.weight, size, fonts.display, tight);
  const right = fromRight.test(label.title);
  write(pen, rows, right ? width - edge : edge, edge + size * up, size * step, right);
  if (!label.line) return;
  const dot = Math.min(width * 0.085, height * 0.07);
  const name = rows.length ? size * (up + (rows.length - 1) * step + down) : 0;
  const sentence = settle(label.line, room - dot * 3, height - edge * 2 - name, print, scaled(pen, small.weight, fonts.text, small.tight));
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
  const share = label.line ? 0.7 : 0.86;
  const print = Math.min(Math.max(width * 0.072, 2.6), 8);
  const name = named(pen, label.title, fonts.display, height - edge * 2, (width - edge * 2) * share, print);
  const { size, rows, step, up, down, tight } = name;
  const right = fromRight.test(label.title);
  const other = fromRight.test(label.line);
  const tall = rows.length ? size * (up + (rows.length - 1) * step) : 0;
  const sentence = settle(label.line, height - edge * 2, width - edge * 2 - tall - size * down, print, scaled(pen, small.weight, fonts.text, small.tight));
  const fine = sentence.size;
  const apart = fine * small.leading;
  const long = type(pen, small.weight, fine, fonts.text, small.tight)(sentence.rows[0] ?? "");
  // The small print stands close to the name, but not in the tail of a "p".
  const below = Math.max(fine * 1.75, size * hang(pen, name, fonts.display, long, right === other) + fine * 0.95);
  const block = tall + (sentence.rows.length ? below + fine * 0.15 + (sentence.rows.length - 1) * apart : 0);
  const top = (width - block) / 2;
  pen.save();
  // Turned to read from the bottom to the top.
  pen.translate(0, height);
  pen.rotate(-Math.PI / 2);
  type(pen, heading.weight, size, fonts.display, tight);
  write(pen, rows, right ? height - edge : edge, top + size * up, size * step, right);
  type(pen, small.weight, fine, fonts.text, small.tight);
  write(pen, sentence.rows, other ? height - edge : edge, top + tall + below, apart, other);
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
  const inside = label.line && !below;
  const print = below ? Math.min(Math.max(width * 0.072, 2.6), 9) : Math.max(radius * 0.13, Math.min(2.2, radius * 0.2));
  const { size, rows, step, up, down, tight } = named(pen, label.title, fonts.display, radius * 1.62, radius * (inside ? 0.72 : 0.95), print);
  const tall = rows.length ? size * (up + (rows.length - 1) * step) : 0;
  const under = height - y - radius;
  const sentence = settle(label.line, below ? width * 0.8 : radius * 1.3, below ? under * 0.8 : radius * 0.66, print, scaled(pen, small.weight, fonts.text, small.tight));
  const fine = sentence.size;
  const rest = Math.max(0, sentence.rows.length - 1) * fine * small.leading;
  const gap = Math.max(fine * 1.9, down > descent ? size * down + fine * 0.95 : 0);
  type(pen, heading.weight, size, fonts.display, tight);
  pen.textAlign = "center";
  pen.direction = fromRight.test(label.title) ? "rtl" : "ltr";
  pen.fillStyle = ground;
  const top = y - (tall + (inside ? gap + fine * 0.1 + rest : 0)) / 2;
  rows.forEach((row, at) => {
    pen.fillText(row, x, top + size * up + at * size * step);
  });
  type(pen, small.weight, fine, fonts.text, small.tight);
  pen.direction = fromRight.test(label.line) ? "rtl" : "ltr";
  if (below) pen.fillStyle = label.ink;
  const from = below ? y + radius + (under - rest) / 2 : top + tall + gap;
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

/**
 * A size at which a new picture looks right. A logo on a clear or plain ground is seen whole. A photo covers the front,
 * unless most of it would be lost, and one in the shape of the whole sheet goes once around.
 */
export function firstSize(sheet: Sheet, image: { width: number; height: number }, ground: Ground = "full"): number {
  const [, , width, height] = sheet.front;
  const shape = image.width / image.height;
  /** How wide it is when it is as tall as the front, in widths of the front. */
  const ratio = (height * shape) / width;
  const whole = Math.min(1, ratio);
  const inPercent = (size: number) => Math.min(400, Math.max(10, Math.round(size * 100)));
  if (ground === "clear") return inPercent(whole * 0.84);
  const like = shape / (sheet.width / sheet.height);
  if (ground === "full" && sheet.closed && like > 0.88 && like < 1.14) return Math.min(400, Math.ceil((sheet.width / width) * 100));
  const lost = Math.max(ratio, 1 / ratio);
  return inPercent(lost > (ground === "plain" ? 1.12 : 2.5) ? whole : Math.max(1, ratio));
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
