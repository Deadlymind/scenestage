// The visitor's own files: pictures for labels and backdrops, and models.
// Each file is written to this device once, so that the draft, which changes
// all the time, only has to name it.
import { readKey, removeKey, writeKey } from "@/kit";
import { StageError } from "./errors";
import { type Ground, groundOf } from "./ground";
import type { Model } from "./model";
import { turns } from "./pause";
import { filesOf, newId, type StageSet } from "./set";

type Stored = { blob: Blob; name: string };
type Entry = Stored & { picture?: ImageBitmap; ground?: Ground; model?: Model; opening?: Promise<void> };
const shelf = "scenestage-files";
const keyOf = (id: string) => `scenestage-file-${id}`;

export const pictureTypes = ".png,.jpg,.jpeg,.webp,.avif,.gif,.svg";
export const modelTypes = ".glb";
const isModel = (name: string) => /\.glb$/i.test(name);
const longest = 4096;

/** Decodes a picture, and makes very large ones smaller. */
async function openPicture(blob: Blob): Promise<ImageBitmap> {
  let picture: ImageBitmap;
  try {
    picture = await createImageBitmap(blob);
  } catch {
    // Drawings (SVG) have to go through an image element.
    const address = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.src = address;
      await image.decode();
      const [width, height] = [image.naturalWidth || 1024, image.naturalHeight || 1024];
      const scale = /svg/.test(blob.type) ? 2048 / Math.max(width, height) : 1;
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
      picture = await createImageBitmap(canvas);
    } catch {
      throw new StageError("This picture could not be read. Save it as PNG or JPEG and try again.");
    } finally {
      URL.revokeObjectURL(address);
    }
  }
  const scale = longest / Math.max(picture.width, picture.height);
  if (scale >= 1) return picture;
  const smaller = await createImageBitmap(picture, { resizeWidth: Math.max(1, Math.round(picture.width * scale)), resizeHeight: Math.max(1, Math.round(picture.height * scale)), resizeQuality: "high" });
  picture.close();
  return smaller;
}

function around(picture: ImageBitmap): Ground {
  const side = 32;
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) return "full";
  pen.drawImage(picture, 0, 0, side, side);
  return groundOf(pen.getImageData(0, 0, side, side).data, side, side);
}

export class Files {
  private readonly entries = new Map<string, Entry>();
  private readonly listeners = new Set<() => void>();
  /** The list of stored files is changed by one at a time. */
  private readonly inTurn = turns();
  /** True when this device has refused to keep the last file. */
  refused = false;

  /** Tells when a file has become ready to be drawn. */
  onReady(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Takes a file in and opens it. Throws a StageError when it cannot be used. */
  async add(file: File): Promise<string> {
    const id = newId();
    this.entries.set(id, { blob: file, name: file.name });
    try {
      await this.open(id);
    } catch (error) {
      this.entries.delete(id);
      throw error;
    }
    try {
      await this.inTurn(async () => {
        await writeKey(keyOf(id), { blob: file, name: file.name } satisfies Stored);
        await writeKey(shelf, [...((await readKey<string[]>(shelf)) ?? []), id]);
      });
      this.refused = false;
    } catch {
      this.refused = true;
    }
    return id;
  }

  private async open(id: string): Promise<void> {
    if (!this.entries.has(id)) {
      const kept = await readKey<Stored>(keyOf(id)).catch(() => undefined);
      if (!kept || !(kept.blob instanceof Blob)) throw new StageError("This file is no longer on this device. Choose it again.");
      if (!this.entries.has(id)) this.entries.set(id, { blob: kept.blob, name: String(kept.name) });
    }
    const entry = this.entries.get(id);
    if (!entry || entry.picture || entry.model) return;
    entry.opening ??= (async () => {
      if (isModel(entry.name)) entry.model = await (await import("./model")).openModel(entry.blob);
      else {
        const picture = await openPicture(entry.blob);
        entry.ground = around(picture);
        entry.picture = picture;
      }
      for (const listener of this.listeners) listener();
    })().finally(() => {
      entry.opening = undefined;
    });
    await entry.opening;
  }

  picture(id: string | null): ImageBitmap | null {
    return (id && this.entries.get(id)?.picture) || null;
  }
  /** What lies around the edge of a picture that is open. */
  ground(id: string | null): Ground {
    return (id && this.entries.get(id)?.ground) || "full";
  }
  model(id: string | null): Model | null {
    return (id && this.entries.get(id)?.model) || null;
  }
  name(id: string | null): string {
    return (id && this.entries.get(id)?.name) || "";
  }

  /** Opens everything a set needs and gives back the ids of files that are gone. */
  async ready(set: StageSet): Promise<string[]> {
    const missing = await Promise.all(filesOf(set).map((id) => this.open(id).then(() => null, () => id)));
    return missing.filter((id): id is string => id !== null);
  }

  /** Throws away stored files that none of these sets use. Files of the last hour stay: another tab may be busy with them. */
  tidy(sets: readonly StageSet[], age = 3_600_000): Promise<void> {
    return this.inTurn(async () => {
      const used = new Set(sets.flatMap(filesOf));
      const all = (await readKey<string[]>(shelf)) ?? [];
      const stay = all.filter((id) => used.has(id) || Number.parseInt(id, 36) > Date.now() - age);
      if (stay.length === all.length) return;
      for (const id of all) if (!stay.includes(id)) await removeKey(keyOf(id));
      await (stay.length ? writeKey(shelf, stay) : removeKey(shelf));
    });
  }
}

/** The files of this page. */
export const files = new Files();
