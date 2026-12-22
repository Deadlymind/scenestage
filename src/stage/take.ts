// Everything that leaves the studio as a file: a picture, a film, a page that
// turns the product, and a ZIP with a whole list of pictures.
import { t } from "@/i18n";
import { StageError } from "./errors";
import { pixels } from "./framing";
import { hex, linear, mix } from "./light";
import { looks } from "./looks";
import { lightingPlan } from "./plan";
import { type Camera, type Format, formats, type StageSet } from "./set";
import type { Studio } from "./studio";
import { viewer } from "./viewer";
import type { Encoded } from "./webm";
import type { Packed } from "./zip";

export const pictureKinds = ["png", "webp", "jpeg"] as const;
export type PictureKind = (typeof pictureKinds)[number];
export const kindNames: Record<PictureKind, string> = { png: "PNG", webp: "WebP", jpeg: "JPEG" };
export const endings: Record<PictureKind, string> = { png: "png", webp: "webp", jpeg: "jpg" };
export const longSides = [800, 1600, 2400, 3200] as const;
export const longRange = [200, 4096] as const;

type Watching = { signal?: AbortSignal; onProgress?: (share: number) => void };

async function encode(canvas: HTMLCanvasElement, kind: PictureKind, quality = 0.92): Promise<{ blob: Blob; kind: PictureKind }> {
  let from = canvas;
  if (kind === "jpeg") {
    // JPEG knows no transparency; without this it would turn black.
    from = document.createElement("canvas");
    from.width = canvas.width;
    from.height = canvas.height;
    const pen = from.getContext("2d");
    if (!pen) throw new StageError("Could not save the image. Try a smaller size.");
    pen.fillStyle = "#FFFFFF";
    pen.fillRect(0, 0, from.width, from.height);
    pen.drawImage(canvas, 0, 0);
  }
  const blob = await new Promise<Blob | null>((resolve) => from.toBlob(resolve, `image/${kind}`, quality));
  if (!blob) throw new StageError("Could not save the image. Try a smaller size.");
  // Some browsers cannot write WebP and give a PNG instead.
  return { blob, kind: blob.type === `image/${kind}` ? kind : "png" };
}

/** One finished picture. `kind` in the answer is what the browser really made. */
export function photo(studio: Studio, set: StageSet, kind: PictureKind, long: number, { signal, onProgress }: Watching = {}): Promise<{ blob: Blob; kind: PictureKind; width: number; height: number }> {
  const { width, height } = pixels(set.camera.format, Math.min(long, studio.largest));
  return studio.hold(async () => {
    const canvas = await studio.take({ set }, { width, height, exposures: studio.exposures(width, height), signal, onProgress });
    return { ...(await encode(canvas, kind)), width, height };
  });
}

const turned = (set: StageSet, by: number): StageSet => ({ ...set, camera: { ...set.camera, turn: (((set.camera.turn + by) % 360) + 360) % 360 } });

export const pageFrames = [12, 24, 36, 72] as const;
/** The 360° page: pictures all around, in one HTML file. */
export function page(studio: Studio, set: StageSet, frames: number, title: string, { signal, onProgress }: Watching = {}): Promise<Blob> {
  const { width, height } = pixels(set.camera.format, 840);
  return studio.hold(async () => {
    const images: string[] = [];
    const canvas = document.createElement("canvas");
    for (let frame = 0; frame < frames; frame++) {
      await studio.take({ set: turned(set, (frame * 360) / frames) }, { width, height, exposures: studio.exposures(width, height, 40, 1200), signal }, canvas);
      const { blob } = await encode(canvas, set.backdrop.kind === "none" ? "webp" : "jpeg", 0.86);
      images.push(await dataUrl(blob));
      onProgress?.((frame + 1) / frames);
    }
    return new Blob([viewer(images, pageLook(set), title)], { type: "text/html" });
  });
}

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** The page around a turning product has the colour of its backdrop. */
function pageLook(set: StageSet): { paper: string; ink: string } {
  const { backdrop } = set;
  const paper = backdrop.kind === "paper" ? backdrop.paper : backdrop.kind === "fade" ? hex(mix(linear(backdrop.top), linear(backdrop.bottom), 0.5)) : looks[set.look].page[set.room].paper;
  const [r, g, b] = linear(paper);
  return { paper, ink: 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? "#10181C" : "#F2F5F6" };
}

export const filmSizes = [480, 720, 1080] as const;
export const filmSeconds = [2, 20] as const;
export type FilmOrder = { seconds: number; /** The short side in pixels. */ size: number; rate: 24 | 30 | 60; way: 1 | -1 };

const even = (value: number) => Math.round(value / 2) * 2;
/** Films need an even number of pixels in both directions. */
export function filmPixels(format: Format, size: number): { width: number; height: number } {
  const ratio = formats[format];
  return ratio >= 1 ? { width: even(size * ratio), height: even(size) } : { width: even(size), height: even(size / ratio) };
}

type Codec = { config: VideoEncoderConfig; name: "V_VP9" | "V_VP8" };
async function codecFor(width: number, height: number, rate: number): Promise<Codec | null> {
  if (typeof VideoEncoder === "undefined") return null;
  // About a tenth of a bit for every pixel keeps soft shadows free of steps.
  const bitrate = Math.round(Math.min(24e6, Math.max(2e6, width * height * rate * 0.11)));
  for (const [codec, name] of [
    ["vp09.00.41.08", "V_VP9"],
    ["vp8", "V_VP8"],
  ] as const) {
    const config: VideoEncoderConfig = { codec, width, height, bitrate, framerate: rate, latencyMode: "quality" };
    const { supported } = await VideoEncoder.isConfigSupported(config).catch(() => ({ supported: false }));
    if (supported) return { config, name };
  }
  return null;
}
/** Whether this browser can write a film at all. */
export const canFilm = async (): Promise<boolean> => (await codecFor(640, 480, 30)) !== null;

/** One turn of the product as a WebM film that repeats without a jump. */
export async function film(studio: Studio, set: StageSet, { seconds, size, rate, way }: FilmOrder, { signal, onProgress }: Watching = {}): Promise<Blob> {
  const { width, height } = filmPixels(set.camera.format, size);
  const codec = await codecFor(width, height, rate);
  if (!codec) throw new StageError("This browser cannot write WebM films. Use Chrome, Edge or Firefox, or save the 360° page.");
  const { webm } = await import("./webm");
  const total = Math.max(2, Math.round(seconds * rate));
  const frames: Encoded[] = [];
  let broken: unknown = null;
  const encoder = new VideoEncoder({
    output(chunk) {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      frames.push({ data, time: chunk.timestamp / 1000, key: chunk.type === "key" });
    },
    error(error) {
      broken = error;
    },
  });
  encoder.configure(codec.config);
  try {
    await studio.hold(async () => {
      const canvas = document.createElement("canvas");
      const flat = document.createElement("canvas");
      flat.width = width;
      flat.height = height;
      const pen = flat.getContext("2d");
      if (!pen) throw new StageError("Could not save the image. Try a smaller size.");
      for (let frame = 0; frame < total; frame++) {
        await studio.take({ set: turned(set, (way * frame * 360) / total), aspect: width / height }, { width, height, exposures: studio.exposures(width, height, 20, 700), signal }, canvas);
        pen.fillStyle = "#FFFFFF";
        pen.fillRect(0, 0, width, height);
        pen.drawImage(canvas, 0, 0);
        const picture = new VideoFrame(flat, { timestamp: Math.round((frame * 1e6) / rate), duration: Math.round(1e6 / rate) });
        encoder.encode(picture, { keyFrame: frame % (rate * 2) === 0 });
        picture.close();
        while (encoder.encodeQueueSize > 3 && !broken) await new Promise((resolve) => setTimeout(resolve, 4));
        if (broken) throw new StageError("The film could not be written. Try a smaller size.");
        onProgress?.((frame + 1) / total);
      }
      await encoder.flush();
    });
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
  if (broken || !frames.length) throw new StageError("The film could not be written. Try a smaller size.");
  return webm({ width, height, codec: codec.name, length: (total * 1000) / rate, frames });
}

/** One kind of picture that a shot list asks for. */
export type Order = { id: string; name: string; format: Format; long: number; kind: PictureKind; clear: boolean };
export type Shooting = { name: string; camera: Camera };

/** Every angle in every size, packed into one ZIP, with the plan of the lights if wanted. */
export function shotList(studio: Studio, set: StageSet, shots: readonly Shooting[], orders: readonly Order[], plan: boolean, { signal, onProgress }: { signal?: AbortSignal; onProgress?: (done: number, share: number) => void } = {}): Promise<Blob> {
  return studio.hold(async () => {
    const { zip } = await import("./zip");
    const files: Packed[] = [];
    let done = 0;
    for (const { name, camera } of shots)
      for (const order of orders) {
        const { width, height } = pixels(order.format, Math.min(order.long, studio.largest));
        const scene: StageSet = { ...set, camera: { ...camera, format: order.format }, backdrop: order.clear ? { ...set.backdrop, kind: "none" } : set.backdrop };
        const canvas = await studio.take({ set: scene }, { width, height, exposures: studio.exposures(width, height, 64, 9000), signal, onProgress: (share) => onProgress?.(done, share) });
        const { blob, kind } = await encode(canvas, order.kind);
        files.push({ name: `${name} - ${order.name} ${width}x${height}.${endings[kind]}`, data: new Uint8Array(await blob.arrayBuffer()) });
        done++;
      }
    if (plan) files.push({ name: `${t("Lighting plan")}.svg`, data: new TextEncoder().encode(lightingPlan(set)) });
    return zip(files);
  });
}
