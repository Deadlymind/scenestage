import { expect, it } from "vitest";
import { groundOf } from "./ground";
import { drawLabel, fill, firstSize, lines, settle, stepOf, wrap } from "./label";
import { type Label, product } from "./set";
import { sheetOf } from "./sheet";

// Every letter is as wide as the type is high times 0.6.
const wide = (text: string) => text.length * 0.6;

it("breaks words into lines of about the same length", () => {
  expect(lines(["The", "long", "wait"], 1, wide)).toEqual(["The long wait"]);
  expect(lines(["A", "very", "long", "wait"], 2, wide)).toEqual(["A very", "long wait"]);
  expect(lines(["a", "b"], 5, wide)).toEqual(["a", "b"]);
});

it("finds the largest type that fits, in as many lines as that takes", () => {
  const tall = fill("The long wait", 60, 200, 0.9, wide);
  const flat = fill("The long wait", 200, 30, 0.9, wide);
  expect(tall.rows.length).toBeGreaterThan(flat.rows.length);
  for (const [{ size, rows }, width] of [
    [tall, 60],
    [flat, 200],
  ] as const)
    for (const row of rows) expect(wide(row) * size).toBeLessThanOrEqual(width + 0.01);
});

it("keeps every word of a long name", () => {
  const name = Array.from({ length: 30 }, (_, at) => `w${at}`).join(" ");
  const { size, rows } = fill(name, 60, 100, 0.9, wide);
  expect(rows.join(" ")).toBe(name);
  for (const row of rows) expect(wide(row) * size).toBeLessThanOrEqual(60.01);
});

it("breaks a name that is written without spaces between its words", () => {
  const name = "長い待ち時間の本";
  const { rows } = fill(name, 20, 200, 1.12, wide);
  expect(rows.length).toBeGreaterThan(1);
  expect(rows.join("")).toBe(name);
});

it("gives letters that reach down more room below", () => {
  expect(stepOf("Soap")).toBeGreaterThan(stepOf("Later"));
  expect(stepOf("石鹸")).toBeGreaterThan(stepOf("Soap"));
});

it("wraps a sentence into a room", () => {
  expect(wrap("40 bags. We counted twice.", 8, wide)).toEqual(["40 bags. We", "counted", "twice."]);
  expect(wrap("   ", 8, wide)).toEqual([]);
});

it("breaks what is longer than a line without losing a letter", () => {
  for (const text of ["泡が入っています。たぶん全部ではありません。", "https://example.com/a/very/long/way/to/some/soap"]) {
    const rows = wrap(text, 9, wide);
    expect(rows.length).toBeGreaterThan(1);
    expect(rows.join("")).toBe(text);
    for (const row of rows) expect(row).not.toMatch(/^[。/]/);
  }
});

it("sets small print smaller before it runs into the name", () => {
  expect(settle("For hands.", 60, 20, 4, wide)).toEqual({ size: 4, rows: ["For hands."] });
  const text = Array.from({ length: 40 }, () => "word").join(" ");
  const { size, rows } = settle(text, 60, 20, 4, wide);
  expect(size).toBeLessThan(4);
  expect(rows.length * size * 1.22).toBeLessThanOrEqual(20);
  expect(rows.join(" ")).toBe(text);
  expect(settle("", 60, 20, 4, wide)).toEqual({ size: 4, rows: [] });
});

const longest = "Rindfleischetikettierungsüberwachungsaufgabenübertragungsgesetz";

it("tears a word of 63 letters rather than print it as a hairline", () => {
  // In one piece it would be 60 / (63 * 0.6) = 1.6 mm high.
  const { size, rows } = settle(longest, 60, 20, 4, wide);
  expect(size).toBe(4);
  expect(rows).toHaveLength(3);
  expect(rows.join("")).toBe(longest);
  for (const row of rows) expect(wide(row) * size).toBeLessThanOrEqual(60);
  // One that is only a little too long stays whole and gets a little smaller.
  const whole = settle("x".repeat(28), 60, 20, 4, wide);
  expect(whole.rows).toHaveLength(1);
  expect(whole.size).toBeGreaterThan(3.3);
  // A letter keeps its marks.
  expect(settle("नीम".repeat(12), 12, 60, 4, wide).rows.every((row) => !/^\p{M}/u.test(row))).toBe(true);
});

it("sets a name no smaller than the small print below it", () => {
  // In one piece it would be 86 / (63 * 0.6) = 2.3 mm high.
  const { size, rows } = fill(longest, 86, 85, 0.84, wide, 6.9);
  expect(size).toBeGreaterThan(6.9);
  expect(rows.length).toBeLessThanOrEqual(5);
  expect(rows.join("")).toBe(longest);
  expect(rows.length * size * 0.84).toBeLessThanOrEqual(85);
  for (const row of rows) expect(wide(row) * size).toBeLessThanOrEqual(86);
  expect(fill("The long wait", 86, 85, 0.84, wide, 6.9)).toEqual(fill("The long wait", 86, 85, 0.84, wide));
});

type Written = { text: string; y: number; size: number };
/** Draws a label with a pen that only remembers what it writes. Letters are 0.6 of the type wide; `up` and `down` say how far they reach. */
function written(kind: "box" | "bottle", label: Partial<Label>, up: (text: string) => number, down: (text: string) => number): Written[] {
  const lines: Written[] = [];
  const nothing = () => undefined;
  const pen = {
    font: "",
    setTransform: nothing,
    fillRect: nothing,
    save: nothing,
    restore: nothing,
    translate: nothing,
    rotate: nothing,
    beginPath: nothing,
    arc: nothing,
    fill: nothing,
    measureText(text: string) {
      const size = this.size();
      return { width: wide(text) * size, actualBoundingBoxAscent: up(text) * size, actualBoundingBoxDescent: down(text) * size };
    },
    fillText(text: string, _x: number, y: number) {
      lines.push({ text, y, size: this.size() });
    },
    size() {
      return Number(/([\d.]+)px/.exec(this.font)?.[1]);
    },
  };
  const one = product(kind, { label });
  const sheet = sheetOf(kind, one.dims);
  if (!sheet) throw new Error("no sheet");
  drawLabel({ width: 0, height: 0, getContext: () => pen } as unknown as HTMLCanvasElement, one, sheet, { display: "Display", text: "Text" }, null);
  return lines;
}

it("gives letters with marks above them the room they need", () => {
  for (const layout of ["stack", "tower", "disc"] as const)
    for (const [title, up, down] of [
      ["नीम साबुन", 1.02, 0.31],
      ["Été", 0.95, 0.01],
      ["Ấm", 1.08, 0.01],
    ] as const) {
      const [first, ...others] = written("box", { layout, title, line: "x" }, () => up, () => down);
      // Nothing is above the edge of the label, and no line stands in the one before it.
      expect(first.y - first.size * up, `${title} ${layout}`).toBeGreaterThan(0);
      let before = first;
      for (const line of others) {
        const tall = line.text === "x" ? 0.7 : up;
        expect(line.y - line.size * tall, `${title} ${layout}`).toBeGreaterThanOrEqual(before.y + before.size * down - 0.01);
        before = line;
      }
    }
});

it("keeps the small print out of the tail of a letter", () => {
  const down = (text: string) => (/[gjpqy]/.test(text) ? 0.2 : 0.01);
  const name = { layout: "tower", title: "Soap" } as const;
  const [soap, long] = written("bottle", { ...name, line: "For hands. Both of them. Every day of the week, twice." }, () => 0.71, down);
  expect(long.y - long.size * 0.73).toBeGreaterThanOrEqual(soap.y + soap.size * 0.2);
  // A short line ends before the "p" and may stand closer.
  const [same, short] = written("bottle", { ...name, line: "For hands." }, () => 0.71, down);
  expect(short.y - same.y).toBeCloseTo(short.size * 1.75);
});

it("shows a logo whole and lets a photo cover the front", () => {
  const sheet = { width: 210, height: 160, front: [72, 0, 66, 160], closed: true, own: true } as const;
  expect(firstSize(sheet, { width: 1000, height: 1000 })).toBe(242);
  // A photo in the shape of the sheet goes once around: 210 / 66.
  expect(firstSize(sheet, { width: 2100, height: 1600 })).toBe(319);
  // Of one that is much wider, or much taller, too little would be left.
  expect(firstSize(sheet, { width: 4000, height: 1000 })).toBe(100);
  expect(firstSize(sheet, { width: 100, height: 2000 })).toBe(12);
  expect(firstSize({ ...sheet, closed: false }, { width: 100, height: 400 })).toBe(100);
  // Logos: 84 per cent of the front on a clear ground, as much as fits on a plain one.
  for (const [width, height] of [
    [3000, 1000],
    [1500, 100],
    [1000, 1000],
    [1000, 3000],
    [2100, 1600],
  ])
    for (const ground of ["clear", "plain"] as const) {
      const shown = (66 * firstSize(sheet, { width, height }, ground)) / 100;
      expect(shown, `${width} × ${height}`).toBeLessThanOrEqual(66);
      expect((shown * height) / width).toBeLessThanOrEqual(161);
      if (ground === "clear") expect(Math.max(shown / 66, (shown * height) / width / 160)).toBeCloseTo(0.84, 1);
    }
  // A label that is almost as tall as the front covers it, also with a plain ground.
  expect(firstSize(sheet, { width: 1100, height: 2400 }, "plain")).toBe(111);
});

it("tells a logo from a photo by what lies around its edge", () => {
  const side = 16;
  const painted = (paint: (x: number, y: number) => readonly [number, number, number, number]) =>
    groundOf(
      Array.from({ length: side * side }, (_, at) => paint(at % side, Math.floor(at / side))).flat(),
      side,
      side,
    );
  const middle = (x: number, y: number) => x > 3 && x < 12 && y > 5 && y < 10;
  expect(painted((x, y) => (middle(x, y) ? [200, 30, 60, 255] : [0, 0, 0, 0]))).toBe("clear");
  expect(painted((x, y) => (middle(x, y) ? [200, 30, 60, 255] : [252, 251, 249, 255]))).toBe("plain");
  expect(painted((x, y) => [x * 15, y * 15, 120, 255])).toBe("full");
  // A photo with one corner cut away is still a photo.
  expect(painted((x, y) => (x + y < 4 ? [0, 0, 0, 0] : [90, 90, 90, 255]))).toBe("full");
});
