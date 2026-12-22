import { expect, it } from "vitest";
import { crc32, distinct, zip } from "./zip";

const text = (words: string) => new TextEncoder().encode(words);

it("knows the usual check sum", () => {
  expect(crc32(text("123456789"))).toBe(0xcbf43926);
});

it("never gives two files the same name", () => {
  expect(distinct(["a.png", "A.png", "a.png", "b"])).toEqual(["a.png", "A 2.png", "a 3.png", "b"]);
});

it("writes an archive whose directory points at every file", async () => {
  const files = [
    { name: "Vorne - 1000x1000.png", data: text("first") },
    { name: "正面.jpg", data: text("second file") },
  ];
  const bytes = new Uint8Array(await zip(files, new Date(2026, 1, 3, 4, 5, 6)).arrayBuffer());
  const view = new DataView(bytes.buffer);
  const end = bytes.length - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  expect(view.getUint16(end + 10, true)).toBe(2);
  let at = view.getUint32(end + 16, true);
  expect(at + view.getUint32(end + 12, true)).toBe(end);
  for (const { name, data } of files) {
    expect(view.getUint32(at, true)).toBe(0x02014b50);
    const long = view.getUint16(at + 28, true);
    expect(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + long))).toBe(name);
    const local = view.getUint32(at + 42, true);
    expect(view.getUint32(local, true)).toBe(0x04034b50);
    expect(view.getUint32(local + 14, true)).toBe(crc32(data));
    const from = local + 30 + view.getUint16(local + 26, true);
    expect([...bytes.subarray(from, from + data.length)]).toEqual([...data]);
    at += 46 + long;
  }
  expect(at).toBe(end);
});
