// Everything that stands on the set, as plain data: the stage draws it, the
// studio edits it, the draft keeps it. Lengths are millimetres, angles degrees.

export const kinds = ["bottle", "can", "box", "phone", "book", "mug", "camera", "headset", "vase", "model"] as const;
export type Kind = (typeof kinds)[number];
/** The shapes that take a label. */
export const shapes = ["bottle", "can", "box", "phone", "book", "mug"] as const satisfies readonly Kind[];
export const samples = ["camera", "headset", "vase"] as const satisfies readonly Kind[];

export const finishes = ["matt", "satin", "gloss", "metal", "glass"] as const;
export type Finish = (typeof finishes)[number];

export type Dim = { key: string; name: string; min: number; max: number; start: number; unit: "mm" | "%" | "°" };
const mm = (key: string, name: string, min: number, max: number, start: number): Dim => ({ key, name, min, max, start, unit: "mm" });
const lean: Dim = { key: "lean", name: "Lean back", min: 0, max: 90, start: 0, unit: "°" };

export const dims: Record<Kind, readonly Dim[]> = {
  bottle: [
    mm("height", "Height", 90, 330, 212),
    mm("width", "Diameter", 36, 120, 66),
    mm("neck", "Neck", 14, 70, 27),
    { key: "shoulder", name: "Shoulder", min: 0, max: 100, start: 34, unit: "%" },
    mm("cap", "Cap height", 8, 70, 24),
    { key: "band", name: "Label height", min: 20, max: 100, start: 100, unit: "%" },
  ],
  can: [mm("height", "Height", 84, 200, 122), mm("width", "Diameter", 48, 100, 66)],
  box: [mm("width", "Width", 20, 320, 104), mm("height", "Height", 12, 320, 152), mm("depth", "Depth", 8, 240, 58)],
  phone: [mm("height", "Height", 110, 280, 150), mm("width", "Width", 54, 220, 72), mm("depth", "Thickness", 5, 16, 8), { ...lean, start: 12 }],
  book: [mm("height", "Height", 90, 340, 210), mm("width", "Width", 70, 300, 140), mm("depth", "Thickness", 6, 80, 24), lean],
  mug: [mm("height", "Height", 60, 150, 94), mm("width", "Diameter", 58, 120, 82)],
  camera: [mm("size", "Longest side", 20, 600, 138)],
  headset: [mm("size", "Longest side", 20, 600, 190)],
  vase: [mm("size", "Longest side", 20, 600, 240)],
  model: [mm("size", "Longest side", 20, 600, 200)],
};

export const lookIds = ["arctic", "daylight", "plum", "mint", "midnight", "studio"] as const;
export type LookId = (typeof lookIds)[number];
export type RoomLight = "bright" | "dark";

export const layouts = ["stack", "tower", "disc"] as const;
export type Layout = (typeof layouts)[number];

export type Label = {
  art: "words" | "picture" | "none";
  title: string;
  line: string;
  layout: Layout;
  ink: string;
  paper: string;
  /** The id of a stored picture. */
  picture: string | null;
  /** Place of the picture, in per cent of the front, from its middle. */
  x: number;
  y: number;
  /** Width of the picture in per cent of the front. */
  size: number;
  turn: number;
};

export type Product = {
  id: string;
  kind: Kind;
  /** The file name of a model that was opened, or a name the visitor gave. */
  name: string;
  x: number;
  z: number;
  turn: number;
  dims: Record<string, number>;
  body: string;
  trim: string;
  finish: Finish;
  label: Label;
  /** Paints the painted parts of a model in one colour. */
  tint: string | null;
  /** The id of a stored GLB file. */
  file: string | null;
  /** Width, height and depth of a model, the longest being 1. */
  shape: readonly [number, number, number];
};

export const lampShapes = ["softbox", "strip", "round", "spot"] as const;
export type LampShape = (typeof lampShapes)[number];
export type Lamp = {
  id: string;
  on: boolean;
  shape: LampShape;
  /** The longest side of the lamp. */
  size: number;
  /** Around the set: 0 is beside the camera, 90 on the right, 180 behind. */
  angle: number;
  /** Above the table: 90 is straight overhead. */
  height: number;
  distance: number;
  /** 100 lights a facing sheet of paper exactly as bright as its colour. */
  power: number;
  colour: string;
  /** Opening of the beam. */
  beam: number;
};

export type Backdrop = {
  kind: "paper" | "fade" | "picture" | "none";
  paper: string;
  /** Extra light on the paper behind the set. */
  light: number;
  top: string;
  bottom: string;
  angle: number;
  picture: string | null;
  size: number;
  x: number;
  y: number;
};

export const floors = ["matt", "glossy", "mirror"] as const;
export type Floor = { kind: (typeof floors)[number]; shadows: boolean };

export const formats = { "1:1": 1, "4:3": 4 / 3, "16:9": 16 / 9, "4:5": 0.8, "9:16": 9 / 16 } as const;
export type Format = keyof typeof formats;
export const stops = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16] as const;

export type Camera = {
  /** The turntable the products stand on. */
  turn: number;
  tilt: number;
  zoom: number;
  x: number;
  y: number;
  /** Focal length on a 36 × 24 mm frame. */
  lens: number;
  /** The f-number, or 0 for sharp from front to back. */
  stop: number;
  kelvin: number;
  exposure: number;
  format: Format;
};
export type Angle = { id: string; name: string; camera: Camera };

export type StageSet = {
  /** The look it was lit with last. */
  look: LookId;
  room: RoomLight;
  products: readonly Product[];
  lamps: readonly Lamp[];
  /** Soft light from all sides. */
  fill: number;
  backdrop: Backdrop;
  floor: Floor;
  camera: Camera;
  angles: readonly Angle[];
};

export const limits = { products: 6, lamps: 4, angles: 12 } as const;

export const ranges = {
  lamp: { size: [80, 1500], angle: [-180, 180], height: [5, 88], distance: [350, 3500], power: [0, 600], beam: [15, 160] },
  label: { x: [-100, 100], y: [-100, 100], size: [10, 400], turn: [-180, 180] },
  product: { x: [-400, 400], z: [-400, 400], turn: [-180, 180] },
  backdrop: { light: [0, 150], angle: [-180, 180], size: [100, 400], x: [-100, 100], y: [-100, 100] },
  camera: { turn: [0, 360], tilt: [0, 90], zoom: [40, 400], x: [-45, 45], y: [-45, 45], lens: [24, 135], kelvin: [2800, 9000], exposure: [-2, 2] },
  fill: [0, 120],
} as const;

export const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
/** Any angle as one between -180 and 180. */
export const around = (angle: number): number => ((((angle + 180) % 360) + 360) % 360) - 180;
/** Any angle as one between 0 and 360. */
export const full = (angle: number): number => ((angle % 360) + 360) % 360;

let last = 0;
/** An id that is unique within the work of one visitor. */
export const newId = (): string => {
  last = Math.max(last + 1, Date.now());
  return last.toString(36);
};

const plainLabel: Label = { art: "words", title: "Plain", line: "It does what it says.", layout: "stack", ink: "#12242B", paper: "#F6F4EE", picture: null, x: 0, y: 0, size: 100, turn: 0 };

const starts: Record<Kind, { body: string; trim: string; finish: Finish; label?: Partial<Label> }> = {
  bottle: { body: "#F6F4EE", trim: "#12242B", finish: "satin", label: { layout: "tower", title: "Soap", line: "For hands. Both of them." } },
  can: { body: "#F6F4EE", trim: "#D9DCDD", finish: "satin", label: { layout: "tower", title: "Fizz", line: "Contains bubbles. Most of them." } },
  box: { body: "#F6F4EE", trim: "#12242B", finish: "matt", label: { layout: "stack", title: "Leaf tea", line: "40 bags. We counted twice." } },
  phone: { body: "#20282C", trim: "#8E979B", finish: "metal", label: { layout: "disc", title: "9:41", line: "Nothing new. Go outside.", paper: "#C2185B", ink: "#FFFFFF" } },
  book: { body: "#F6F4EE", trim: "#EDE6D6", finish: "matt", label: { layout: "stack", title: "The long wait", line: "A novel in one queue" } },
  mug: { body: "#F6F4EE", trim: "#F6F4EE", finish: "gloss", label: { layout: "disc", title: "Later", line: "First, coffee." } },
  camera: { body: "#BD522A", trim: "#26252A", finish: "satin", label: { art: "none" } },
  headset: { body: "#BD522A", trim: "#26252A", finish: "satin", label: { art: "none" } },
  vase: { body: "#BD522A", trim: "#F3EBDE", finish: "satin", label: { art: "none" } },
  model: { body: "#D9DCDD", trim: "#26252A", finish: "satin", label: { art: "none" } },
};

export function product(kind: Kind, given: Partial<Omit<Product, "label" | "dims">> & { label?: Partial<Label>; dims?: Record<string, number> } = {}): Product {
  const start = starts[kind];
  const { label, dims: sizes, ...rest } = given;
  return {
    id: newId(),
    kind,
    name: "",
    x: 0,
    z: 0,
    turn: 0,
    body: start.body,
    trim: start.trim,
    finish: start.finish,
    tint: null,
    file: null,
    shape: [1, 1, 1],
    ...rest,
    dims: { ...Object.fromEntries(dims[kind].map((dim) => [dim.key, dim.start])), ...sizes },
    label: { ...plainLabel, paper: start.body, ...start.label, ...label },
  };
}

export function lamp(given: Partial<Lamp> = {}): Lamp {
  return { id: newId(), on: true, shape: "softbox", size: 700, angle: -45, height: 45, distance: 1100, power: 100, colour: "#FFFFFF", beam: 140, ...given };
}

export const plainBackdrop: Backdrop = { kind: "paper", paper: "#E2E5E7", light: 60, top: "#FFFFFF", bottom: "#D9DCDD", angle: 0, picture: null, size: 100, x: 0, y: 0 };
export const plainCamera: Camera = { turn: 0, tilt: 12, zoom: 100, x: 0, y: 0, lens: 70, stop: 0, kelvin: 6500, exposure: 0, format: "4:3" };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const colour = (value: unknown, otherwise: string): string => (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : otherwise);
const within = (value: unknown, [low, high]: readonly [number, number] | readonly number[], otherwise: number): number =>
  typeof value === "number" && Number.isFinite(value) ? clamp(value, low, high) : otherwise;
const words = (value: unknown, otherwise: string, most: number): string => (typeof value === "string" ? value.slice(0, most) : otherwise);
const one = <T extends string | number>(value: unknown, list: readonly T[], otherwise: T): T => (list.includes(value as T) ? (value as T) : otherwise);
const idOr = (value: unknown): string => (typeof value === "string" && /^[\w-]{1,64}$/.test(value) ? value : newId());
const file = (value: unknown): string | null => (typeof value === "string" && value.length > 0 && value.length < 80 ? value : null);

function readLabel(value: unknown, start: Label): Label {
  const from = isRecord(value) ? value : {};
  const { label } = ranges;
  return {
    art: one(from.art, ["words", "picture", "none"], start.art),
    title: words(from.title, start.title, 80),
    line: words(from.line, start.line, 200),
    layout: one(from.layout, layouts, start.layout),
    ink: colour(from.ink, start.ink),
    paper: colour(from.paper, start.paper),
    picture: file(from.picture),
    x: within(from.x, label.x, 0),
    y: within(from.y, label.y, 0),
    size: within(from.size, label.size, 100),
    turn: within(from.turn, label.turn, 0),
  };
}

function readProduct(value: unknown): Product | null {
  if (!isRecord(value) || !kinds.includes(value.kind as Kind)) return null;
  const kind = value.kind as Kind;
  const start = product(kind);
  const sizes = isRecord(value.dims) ? value.dims : {};
  if (kind === "model" && !file(value.file)) return null;
  return {
    id: idOr(value.id),
    kind,
    name: words(value.name, "", 120),
    x: within(value.x, ranges.product.x, 0),
    z: within(value.z, ranges.product.z, 0),
    turn: within(value.turn, ranges.product.turn, 0),
    dims: Object.fromEntries(dims[kind].map((dim) => [dim.key, within(sizes[dim.key], [dim.min, dim.max], dim.start)])),
    body: colour(value.body, start.body),
    trim: colour(value.trim, start.trim),
    finish: one(value.finish, finishes, start.finish),
    label: readLabel(value.label, start.label),
    tint: typeof value.tint === "string" ? colour(value.tint, start.body) : null,
    file: file(value.file),
    shape: Array.isArray(value.shape) && value.shape.length === 3 ? [within(value.shape[0], [0.001, 1], 1), within(value.shape[1], [0.001, 1], 1), within(value.shape[2], [0.001, 1], 1)] : [1, 1, 1],
  };
}

function readLamp(value: unknown): Lamp | null {
  if (!isRecord(value)) return null;
  const start = lamp();
  const range = ranges.lamp;
  return {
    id: idOr(value.id),
    on: value.on !== false,
    shape: one(value.shape, lampShapes, start.shape),
    size: within(value.size, range.size, start.size),
    angle: within(value.angle, range.angle, start.angle),
    height: within(value.height, range.height, start.height),
    distance: within(value.distance, range.distance, start.distance),
    power: within(value.power, range.power, start.power),
    colour: colour(value.colour, start.colour),
    beam: within(value.beam, range.beam, start.beam),
  };
}

function readCamera(value: unknown): Camera {
  const from = isRecord(value) ? value : {};
  const range = ranges.camera;
  const start = plainCamera;
  return {
    turn: within(from.turn, range.turn, start.turn),
    tilt: within(from.tilt, range.tilt, start.tilt),
    zoom: within(from.zoom, range.zoom, start.zoom),
    x: within(from.x, range.x, start.x),
    y: within(from.y, range.y, start.y),
    lens: within(from.lens, range.lens, start.lens),
    stop: one(from.stop, [0, ...stops], start.stop),
    kelvin: within(from.kelvin, range.kelvin, start.kelvin),
    exposure: within(from.exposure, range.exposure, start.exposure),
    format: one(from.format, Object.keys(formats) as Format[], start.format),
  };
}

/** Reads a list. No two of its things have the same id: whoever changes one of them would change both. */
function list<T extends { id: string }>(value: unknown, read: (entry: unknown) => T | null, most: number): T[] {
  if (!Array.isArray(value)) return [];
  const known = new Set<string>();
  return value
    .map(read)
    .filter((entry): entry is T & NonNullable<T> => entry !== null)
    .slice(0, most)
    .map((entry) => {
      const own = known.has(entry.id) ? { ...entry, id: newId() } : entry;
      known.add(own.id);
      return own;
    });
}

/** Makes a set out of something that was stored or handed over, or null when it is none. */
export function readSet(value: unknown): StageSet | null {
  if (!isRecord(value) || !Array.isArray(value.products) || !Array.isArray(value.lamps)) return null;
  const backdrop = isRecord(value.backdrop) ? value.backdrop : {};
  const floor = isRecord(value.floor) ? value.floor : {};
  const range = ranges.backdrop;
  const start = plainBackdrop;
  return {
    look: one(value.look, lookIds, "arctic"),
    room: one(value.room, ["bright", "dark"], "bright"),
    products: list(value.products, readProduct, limits.products),
    lamps: list(value.lamps, readLamp, limits.lamps),
    fill: within(value.fill, ranges.fill, 40),
    backdrop: {
      kind: one(backdrop.kind, ["paper", "fade", "picture", "none"], start.kind),
      paper: colour(backdrop.paper, start.paper),
      light: within(backdrop.light, range.light, start.light),
      top: colour(backdrop.top, start.top),
      bottom: colour(backdrop.bottom, start.bottom),
      angle: within(backdrop.angle, range.angle, start.angle),
      picture: file(backdrop.picture),
      size: within(backdrop.size, range.size, start.size),
      x: within(backdrop.x, range.x, start.x),
      y: within(backdrop.y, range.y, start.y),
    },
    floor: { kind: one(floor.kind, floors, "matt"), shadows: floor.shadows !== false },
    camera: readCamera(value.camera),
    angles: list(value.angles, (entry) => (isRecord(entry) ? { id: idOr(entry.id), name: words(entry.name, "", 60), camera: readCamera(entry.camera) } : null), limits.angles),
  };
}

/** The set from another place. The colours stay as the light of today needs them. */
export const seenFrom = (set: StageSet, camera: Camera): StageSet => ({ ...set, camera: { ...camera, kelvin: set.camera.kelvin, exposure: set.camera.exposure } });

/** The stored files a set needs. */
export function filesOf(set: StageSet): string[] {
  const all = [set.backdrop.picture, ...set.products.flatMap((item) => [item.file, item.label.picture])];
  return [...new Set(all.filter((id): id is string => id !== null))];
}
