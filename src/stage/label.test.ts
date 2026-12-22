import { expect, it } from "vitest";
import { fill, firstSize, lines, settle, stepOf, wrap } from "./label";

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

it("covers the front with a picture, or goes once around with a wide one", () => {
  const sheet = { width: 210, height: 160, front: [72, 0, 66, 160], closed: true, own: true } as const;
  expect(firstSize(sheet, { width: 1000, height: 1000 })).toBe(242);
  expect(firstSize(sheet, { width: 4000, height: 1000 })).toBe(319);
  expect(firstSize({ ...sheet, closed: false }, { width: 100, height: 400 })).toBe(100);
});
