// Six ways to light a set, each for a bright room and for a dark one. They
// also colour the pages: the paper of the set is the paper of the site.
import { type Lamp, lamp, type LookId, plainBackdrop, plainCamera, type Product, type RoomLight, type StageSet } from "./set";

type Ink = { paper: string; ink: string; gel: string; on: string };
type Recipe = {
  paper: string;
  /** Extra light on the paper behind the set. */
  light: number;
  fill: number;
  kelvin: number;
  exposure?: number;
  floor?: "glossy";
  lamps: readonly Partial<Lamp>[];
};
export type Look = {
  name: string;
  /** Colours of the pages. The style sheet has the same ones. */
  page: Record<RoomLight, Ink>;
  recipe: Record<RoomLight, Recipe>;
};

export const looks: Record<LookId, Look> = {
  arctic: {
    name: "Arctic",
    page: { bright: { paper: "#BFD9DB", ink: "#0E2A33", gel: "#C2185B", on: "#FFFFFF" }, dark: { paper: "#0C1518", ink: "#E6F0F1", gel: "#C2185B", on: "#FFFFFF" } },
    recipe: {
      bright: {
        paper: "#AEC5CD",
        light: 58,
        fill: 24,
        kelvin: 4600,
        lamps: [
          { shape: "softbox", colour: "#FFD9A8", angle: -58, height: 44, distance: 2000, power: 122, size: 480, beam: 150 },
          { shape: "round", colour: "#C2185B", angle: 135, height: 16, distance: 600, power: 240, size: 200, beam: 70 },
        ],
      },
      dark: {
        paper: "#22353D",
        light: 0,
        fill: 7,
        kelvin: 4600,
        lamps: [
          { shape: "softbox", colour: "#FFD9A8", angle: -58, height: 34, distance: 2000, power: 165, size: 480, beam: 56 },
          { shape: "round", colour: "#C2185B", angle: 140, height: 26, distance: 800, power: 460, size: 200, beam: 110 },
        ],
      },
    },
  },
  daylight: {
    name: "Daylight",
    page: { bright: { paper: "#F2D074", ink: "#2A2006", gel: "#1E5BB8", on: "#FFFFFF" }, dark: { paper: "#17130A", ink: "#F6EFDC", gel: "#2F6FD0", on: "#FFFFFF" } },
    recipe: {
      // The sun through a window: small, far away and low.
      bright: {
        paper: "#EBC35C",
        light: 60,
        fill: 26,
        kelvin: 5200,
        lamps: [
          { shape: "round", colour: "#FFE7BF", angle: -72, height: 32, distance: 3000, power: 150, size: 130, beam: 150 },
          { shape: "round", colour: "#1E5BB8", angle: 118, height: 20, distance: 700, power: 170, size: 260, beam: 80 },
        ],
      },
      dark: {
        paper: "#4A3A14",
        light: 0,
        fill: 6,
        kelvin: 5200,
        lamps: [
          { shape: "spot", colour: "#FFDE9E", angle: -66, height: 34, distance: 2200, power: 200, size: 120, beam: 30 },
          { shape: "round", colour: "#2F6FD0", angle: 130, height: 24, distance: 800, power: 420, size: 260, beam: 110 },
        ],
      },
    },
  },
  plum: {
    name: "Plum",
    page: { bright: { paper: "#CBB7E6", ink: "#25123F", gel: "#B23408", on: "#FFFFFF" }, dark: { paper: "#130E1C", ink: "#F0EAF8", gel: "#D1470F", on: "#FFFFFF" } },
    recipe: {
      bright: {
        paper: "#BAA5D3",
        light: 62,
        fill: 26,
        kelvin: 5600,
        lamps: [
          { shape: "softbox", colour: "#FFF0E6", angle: -30, height: 58, distance: 1800, power: 112, size: 700, beam: 150 },
          { shape: "strip", colour: "#F0641E", angle: 104, height: 18, distance: 620, power: 210, size: 520, beam: 84 },
        ],
      },
      dark: {
        paper: "#2E2342",
        light: 0,
        fill: 7,
        kelvin: 5600,
        lamps: [
          { shape: "softbox", colour: "#FFE9DC", angle: -36, height: 48, distance: 1800, power: 130, size: 700, beam: 52 },
          { shape: "strip", colour: "#F0641E", angle: 112, height: 20, distance: 700, power: 420, size: 520, beam: 110 },
        ],
      },
    },
  },
  mint: {
    name: "Mint",
    page: { bright: { paper: "#B2DCC0", ink: "#0C2E1D", gel: "#6A2CB0", on: "#FFFFFF" }, dark: { paper: "#0C1711", ink: "#E6F4EB", gel: "#8347CC", on: "#FFFFFF" } },
    recipe: {
      bright: {
        paper: "#A3CAB2",
        light: 58,
        fill: 26,
        kelvin: 5400,
        lamps: [
          { shape: "softbox", colour: "#FFF1D2", angle: 52, height: 46, distance: 1900, power: 124, size: 520, beam: 150 },
          { shape: "round", colour: "#7A35C8", angle: -128, height: 18, distance: 620, power: 300, size: 220, beam: 76 },
        ],
      },
      dark: {
        paper: "#1D3527",
        light: 0,
        fill: 7,
        kelvin: 5400,
        lamps: [
          { shape: "softbox", colour: "#FFF1D2", angle: 56, height: 36, distance: 1900, power: 160, size: 520, beam: 54 },
          { shape: "round", colour: "#8347CC", angle: -138, height: 26, distance: 800, power: 520, size: 220, beam: 112 },
        ],
      },
    },
  },
  midnight: {
    name: "Midnight",
    page: { bright: { paper: "#1C2650", ink: "#EAEFFF", gel: "#FF9A5C", on: "#1C1030" }, dark: { paper: "#0B0F20", ink: "#E8ECFC", gel: "#FF9A5C", on: "#1C1030" } },
    recipe: {
      bright: {
        paper: "#1F2B5C",
        light: 62,
        fill: 16,
        kelvin: 6200,
        floor: "glossy",
        lamps: [
          { shape: "strip", colour: "#DDE8FF", angle: -98, height: 24, distance: 900, power: 150, size: 900, beam: 130 },
          { shape: "strip", colour: "#FF9A5C", angle: 102, height: 22, distance: 800, power: 190, size: 900, beam: 120 },
        ],
      },
      dark: {
        paper: "#151C3D",
        light: 0,
        fill: 6,
        kelvin: 6200,
        floor: "glossy",
        lamps: [
          { shape: "strip", colour: "#C9DAFF", angle: -104, height: 22, distance: 900, power: 170, size: 900, beam: 110 },
          { shape: "strip", colour: "#FF9A5C", angle: 108, height: 22, distance: 800, power: 260, size: 900, beam: 110 },
        ],
      },
    },
  },
  studio: {
    name: "Studio",
    page: { bright: { paper: "#E2E5E7", ink: "#15181B", gel: "#C4122F", on: "#FFFFFF" }, dark: { paper: "#121416", ink: "#ECEEF0", gel: "#D2203C", on: "#FFFFFF" } },
    recipe: {
      // The plain packshot: one large soft light from above and one from the side.
      bright: {
        paper: "#DDE0E2",
        light: 66,
        fill: 34,
        kelvin: 6500,
        lamps: [
          { shape: "softbox", colour: "#FFFFFF", angle: -24, height: 72, distance: 1300, power: 78, size: 1100, beam: 156 },
          { shape: "strip", colour: "#FFFFFF", angle: 84, height: 20, distance: 900, power: 62, size: 900, beam: 140 },
        ],
      },
      dark: {
        paper: "#2A2D30",
        light: 0,
        fill: 8,
        kelvin: 6500,
        lamps: [
          { shape: "softbox", colour: "#FFFFFF", angle: -24, height: 70, distance: 1300, power: 110, size: 1100, beam: 60 },
          { shape: "strip", colour: "#FFFFFF", angle: 112, height: 20, distance: 900, power: 240, size: 900, beam: 110 },
        ],
      },
    },
  },
};

/** Lamps, paper, floor and white balance of a look. The products and the framing stay. */
export function light(set: StageSet, id: LookId, room: RoomLight = "bright"): StageSet {
  const recipe = looks[id].recipe[room];
  // A lamp keeps its id, so that the chosen one stays chosen. After one was removed, another may already have the usual name.
  const ids = new Set(set.lamps.slice(0, recipe.lamps.length).map((one) => one.id));
  const free = () => {
    let number = 1;
    while (ids.has(`lamp-${number}`)) number++;
    ids.add(`lamp-${number}`);
    return `lamp-${number}`;
  };
  return {
    ...set,
    look: id,
    room,
    lamps: recipe.lamps.map((given, index) => lamp({ ...given, id: set.lamps[index]?.id ?? free() })),
    fill: recipe.fill,
    backdrop: { ...plainBackdrop, paper: recipe.paper, light: recipe.light },
    floor: { kind: recipe.floor ?? "matt", shadows: true },
    camera: { ...set.camera, kelvin: recipe.kelvin, exposure: recipe.exposure ?? 0 },
  };
}

/** A set with these products, lit with a look. */
export const staged = (products: readonly Product[], id: LookId, room: RoomLight = "bright", camera: Partial<StageSet["camera"]> = {}): StageSet =>
  light({ look: id, room, products, lamps: [], fill: 0, backdrop: plainBackdrop, floor: { kind: "matt", shadows: true }, camera: { ...plainCamera, ...camera }, angles: [] }, id, room);

/** The same light for a larger group: lamps further away and larger, as bright as before in the middle. */
export const wider = (set: StageSet, by: number): StageSet => ({ ...set, lamps: set.lamps.map((each) => ({ ...each, distance: Math.min(3500, each.distance * by), size: Math.min(1500, each.size * by) })) });
