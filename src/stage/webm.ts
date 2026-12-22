// Writes encoded pictures into a WebM file (Matroska). The browser encodes
// the film; it has no way of putting it into a file, so that happens here.

export type Encoded = {
  data: Uint8Array;
  /** Milliseconds from the start. */
  time: number;
  key: boolean;
};
type Film = { width: number; height: number; codec: "V_VP9" | "V_VP8"; length: number; frames: readonly Encoded[] };
type Bytes = Uint8Array<ArrayBuffer>;

const joined = (parts: readonly Uint8Array[]): Bytes => {
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
};
/** The id of an element, as it stands in the file. */
const idOf = (id: number): number[] => {
  const bytes: number[] = [];
  for (let rest = id; rest > 0; rest = Math.floor(rest / 256)) bytes.unshift(rest % 256);
  return bytes;
};
/** A length in eight bytes: the first one says so. */
const lengthOf = (size: number): number[] => {
  const bytes = [1];
  for (let shift = 6; shift >= 0; shift--) bytes.push(Math.floor(size / 256 ** shift) % 256);
  return bytes;
};
const element = (id: number, ...content: readonly Uint8Array[]): Bytes => {
  const body = joined(content);
  return joined([Uint8Array.from([...idOf(id), ...lengthOf(body.length)]), body]);
};
const whole = (value: number, bytes = 8): Uint8Array => Uint8Array.from({ length: bytes }, (_, at) => Math.floor(value / 256 ** (bytes - 1 - at)) % 256);
const text = (value: string): Uint8Array => new TextEncoder().encode(value);
const real = (value: number): Uint8Array => {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setFloat64(0, value);
  return bytes;
};

const id = { head: 0x1a45dfa3, segment: 0x18538067, seek: 0x114d9b74, info: 0x1549a966, tracks: 0x1654ae6b, cluster: 0x1f43b675, cues: 0x1c53bb6b };
/** A cluster holds at most this many milliseconds; its times are 16 bits wide. */
const longest = 4000;

export function webm({ width, height, codec, length, frames }: Film): Blob {
  const head = element(id.head, element(0x4286, whole(1, 1)), element(0x42f7, whole(1, 1)), element(0x42f2, whole(4, 1)), element(0x42f3, whole(8, 1)), element(0x4282, text("webm")), element(0x4287, whole(4, 1)), element(0x4285, whole(2, 1)));
  const info = element(id.info, element(0x2ad7b1, whole(1_000_000, 4)), element(0x4489, real(length)), element(0x4d80, text("SceneStage")), element(0x5741, text("SceneStage")));
  const tracks = element(
    id.tracks,
    element(
      0xae,
      element(0xd7, whole(1, 1)),
      element(0x73c5, whole(1, 1)),
      element(0x9c, whole(0, 1)),
      element(0x86, text(codec)),
      element(0x83, whole(1, 1)),
      element(0xe0, element(0xb0, whole(width, 2)), element(0xba, whole(height, 2))),
    ),
  );

  const clusters: { time: number; bytes: Bytes }[] = [];
  let open: { time: number; blocks: Bytes[] } | null = null;
  const close = () => {
    if (open) clusters.push({ time: open.time, bytes: element(id.cluster, element(0xe7, whole(open.time, 4)), ...open.blocks) });
  };
  for (const frame of frames) {
    const time = Math.round(frame.time);
    // Every cluster starts with a full picture, so that players can jump there.
    if (!open || (frame.key && time > open.time) || time - open.time > longest) {
      close();
      open = { time, blocks: [] };
    }
    const offset = time - open.time;
    open.blocks.push(element(0xa3, Uint8Array.from([0x81, (offset >> 8) & 255, offset & 255, frame.key ? 0x80 : 0]), frame.data));
  }
  close();

  const seekTo = (target: number, place: number) => element(0x4dbb, element(0x53ab, Uint8Array.from(idOf(target))), element(0x53ac, whole(place)));
  const seek = (places: readonly [number, number, number]) => element(id.seek, seekTo(id.info, places[0]), seekTo(id.tracks, places[1]), seekTo(id.cues, places[2]));
  const start = seek([0, 0, 0]).length;
  let place = start + info.length + tracks.length;
  const cues: Bytes[] = [];
  for (const { time, bytes } of clusters) {
    cues.push(element(0xbb, element(0xb3, whole(time, 4)), element(0xb7, element(0xf7, whole(1, 1)), element(0xf1, whole(place)))));
    place += bytes.length;
  }
  const body = [seek([start, start + info.length, place]), info, tracks, ...clusters.map(({ bytes }) => bytes), element(id.cues, ...cues)];
  const size = body.reduce((sum, part) => sum + part.length, 0);
  return new Blob([head, Uint8Array.from([...idOf(id.segment), ...lengthOf(size)]), ...body], { type: "video/webm" });
}
