import { expect, it } from "vitest";
import { webm } from "./webm";

type Element = { id: number; from: number; to: number };
const masters = new Set([0x18538067, 0x1549a966, 0x1654ae6b, 0xae, 0xe0, 0x1f43b675, 0x1c53bb6b, 0xbb, 0xb7, 0x114d9b74, 0x4dbb, 0x1a45dfa3]);

/** Reads the elements of a Matroska file, as a player does. */
function read(bytes: Uint8Array, from = 0, to = bytes.length): Element[] {
  const found: Element[] = [];
  let at = from;
  while (at < to) {
    const long = Math.clz32(bytes[at]) - 23;
    let id = 0;
    for (let step = 0; step < long; step++) id = id * 256 + bytes[at + step];
    at += long;
    const wide = Math.clz32(bytes[at]) - 23;
    let size = bytes[at] & (0xff >> wide);
    for (let step = 1; step < wide; step++) size = size * 256 + bytes[at + step];
    at += wide;
    found.push({ id, from: at, to: at + size });
    if (masters.has(id)) found.push(...read(bytes, at, at + size));
    at += size;
  }
  expect(at).toBe(to);
  return found;
}
const number = (bytes: Uint8Array, { from, to }: Element) => bytes.subarray(from, to).reduce((sum, byte) => sum * 256 + byte, 0);

it("writes a film that players can open and jump around in", async () => {
  const frames = Array.from({ length: 150 }, (_, index) => ({ data: new Uint8Array(40 + (index % 7)).fill(index), time: (index * 1000) / 30, key: index % 60 === 0 }));
  const bytes = new Uint8Array(await webm({ width: 720, height: 900, codec: "V_VP9", length: 5000, frames }).arrayBuffer());
  const all = read(bytes);
  const one = (id: number) => all.filter((element) => element.id === id);

  expect(new TextDecoder().decode(bytes.subarray(one(0x4282)[0].from, one(0x4282)[0].to))).toBe("webm");
  expect(new DataView(bytes.buffer).getFloat64(one(0x4489)[0].from)).toBe(5000);
  expect(number(bytes, one(0xb0)[0])).toBe(720);
  expect(number(bytes, one(0xba)[0])).toBe(900);

  // Every frame is there, and its time is that of its cluster plus its own.
  const clusters = one(0x1f43b675);
  const times = clusters.flatMap((cluster) => {
    const start = number(bytes, all.find((element) => element.id === 0xe7 && element.from > cluster.from && element.to <= cluster.to) as Element);
    return one(0xa3)
      .filter((block) => block.from > cluster.from && block.to <= cluster.to)
      .map((block) => start + new DataView(bytes.buffer).getInt16(block.from + 1));
  });
  expect(times).toEqual(frames.map(({ time }) => Math.round(time)));

  // The index points at the clusters.
  const segment = one(0x18538067)[0];
  const places = one(0xf1).map((element) => segment.from + number(bytes, element));
  expect(places).toEqual(clusters.map((cluster) => cluster.from - 12));
  const seek = one(0x53ac).map((element) => segment.from + number(bytes, element));
  expect(seek.map((place) => new DataView(bytes.buffer).getUint32(place))).toEqual([0x1549a966, 0x1654ae6b, 0x1c53bb6b]);
});
