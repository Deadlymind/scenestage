// Puts files into one ZIP. They are stored as they are: pictures and films do
// not get smaller by packing them twice.

const table = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
export function crc32(bytes: Uint8Array): number {
  let sum = 0xffffffff;
  for (const byte of bytes) sum = table[(sum ^ byte) & 255] ^ (sum >>> 8);
  return (sum ^ 0xffffffff) >>> 0;
}

export type Packed = { name: string; data: Uint8Array };

/** Two files never get the same name: the second one becomes "name 2.png". */
export function distinct(names: readonly string[]): string[] {
  const taken = new Set<string>();
  return names.map((name) => {
    const dot = name.lastIndexOf(".");
    const [stem, ending] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
    let free = name;
    for (let count = 2; taken.has(free.toLowerCase()); count++) free = `${stem} ${count}${ending}`;
    taken.add(free.toLowerCase());
    return free;
  });
}

export function zip(files: readonly Packed[], now = new Date()): Blob {
  const names = distinct(files.map(({ name }) => name));
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = (Math.max(0, now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const index: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  files.forEach(({ data }, at) => {
    const name = new TextEncoder().encode(names[at]);
    const sum = crc32(data);
    // The part that both headers share: version, UTF-8 names, stored, time, sum, sizes, name length.
    const common = (view: DataView, from: number) => {
      [20, 0x0800, 0, time, date].forEach((value, place) => {
        view.setUint16(from + place * 2, value, true);
      });
      view.setUint32(from + 10, sum, true);
      view.setUint32(from + 14, data.length, true);
      view.setUint32(from + 18, data.length, true);
      view.setUint16(from + 22, name.length, true);
    };
    const local = new Uint8Array(30 + name.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    common(localView, 4);
    local.set(name, 30);
    const entry = new Uint8Array(46 + name.length);
    const entryView = new DataView(entry.buffer);
    entryView.setUint32(0, 0x02014b50, true);
    entryView.setUint16(4, 20, true);
    common(entryView, 6);
    entryView.setUint32(42, offset, true);
    entry.set(name, 46);
    parts.push(local, new Uint8Array(data));
    index.push(entry);
    offset += local.length + data.length;
  });
  const size = index.reduce((sum, entry) => sum + entry.length, 0);
  const end = new Uint8Array(22);
  const view = new DataView(end.buffer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(8, files.length, true);
  view.setUint16(10, files.length, true);
  view.setUint32(12, size, true);
  view.setUint32(16, offset, true);
  return new Blob([...parts, ...index, end], { type: "application/zip" });
}
