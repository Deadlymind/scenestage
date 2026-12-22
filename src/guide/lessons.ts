// The sets on the guide page: five steps to a picture, and three lessons
// about light. A lesson has a single control, because one change at a time is
// easier to see.
import { staged } from "@/stage/looks";
import { type LookId, plainBackdrop, type Product, product, type RoomLight, type StageSet } from "@/stage/set";

export type Step = {
  id: string;
  title: string;
  text: string;
  /** The name of its finished picture. */
  still: string;
  set: (room: RoomLight) => StageSet;
};

const bottle = (given: Partial<Product> = {}) => product("bottle", { id: "guide-bottle", ...given });
const wide = { tilt: 10, lens: 80, zoom: 84, y: -4 } as const;
const close = { tilt: 4, turn: 24, lens: 100, zoom: 128, x: 4, y: -16 } as const;
/** Before the lamps hang there is only the light of the room. */
const unlit = (set: StageSet, room: RoomLight): StageSet => ({ ...set, lamps: [], fill: room === "dark" ? 26 : 62, backdrop: { ...plainBackdrop, paper: set.backdrop.paper, light: 0 } });

export const steps: readonly Step[] = [
  {
    id: "table",
    title: "Put something on the table",
    text: "Pick one of six shapes and type in its measurements, or open your own GLB model.",
    still: "step-table",
    set: (room) => unlit(staged([bottle({ trim: "#F6F4EE", label: { ...bottle().label, art: "none" } })], "arctic", room, wide), room),
  },
  {
    id: "label",
    title: "Give it a label",
    text: "Write two lines, or wrap a picture around it and drag it into place.",
    still: "step-label",
    set: (room) => unlit(staged([bottle()], "arctic", room, wide), room),
  },
  {
    id: "lamps",
    title: "Hang the lamps",
    text: "Choose a gel for a finished light, then drag the lamps around the table on the plan.",
    still: "step-lamps",
    set: (room) => staged([bottle()], "arctic", room, wide),
  },
  {
    id: "angle",
    title: "Find the angle",
    text: "Drag the set to turn it and scroll to come closer. Keep every angle you like.",
    still: "step-angle",
    set: (room) => staged([bottle()], "arctic", room, close),
  },
  {
    id: "shutter",
    title: "Press the shutter",
    text: "Save one picture, a list of sizes, a film or a page that turns.",
    still: "step-angle",
    set: (room) => staged([bottle()], "arctic", room, close),
  },
];

export type Lesson = {
  id: string;
  look: LookId;
  title: string;
  text: string;
  /** What the picture shows, for people who do not see it. */
  picture: string;
  /** The one thing to change. */
  dial: { name: string; unit: string; min: number; max: number; start: number };
  set: (value: number, room: RoomLight) => StageSet;
};

export const lessons: readonly Lesson[] = [
  {
    id: "soft",
    look: "studio",
    title: "A large lamp makes a soft shadow",
    text: "Light from a large lamp reaches around the product, so its shadow has no edge. Shops like that light, because nothing distracts from the label. Make the lamp smaller and watch the shadow harden.",
    picture: "A box and a mug under a single lamp",
    dial: { name: "Size of the lamp", unit: "cm", min: 8, max: 150, start: 110 },
    set: (value, room) => {
      const set = staged([product("box", { id: "soft-box", x: -52, z: -22, turn: 18 }), product("mug", { id: "soft-mug", x: 58, z: 34, turn: -28 })], "studio", room, { tilt: 15, lens: 80, zoom: 92, y: -4 });
      const [key] = set.lamps;
      return { ...set, lamps: [{ ...key, angle: -62, height: 40, distance: 1000, size: value * 10, power: room === "dark" ? 150 : 104, beam: room === "dark" ? 72 : 150 }] };
    },
  },
  {
    id: "low",
    look: "daylight",
    title: "The height sets the time of day",
    text: "A lamp that hangs low throws a long shadow, like the sun in the evening. High up it looks like noon. It stands three metres away and is small, and that keeps the shadow sharp.",
    picture: "A bottle and its long shadow on yellow paper",
    dial: { name: "Height of the lamp", unit: "°", min: 12, max: 75, start: 26 },
    set: (value, room) => {
      const set = staged([bottle({ id: "low-bottle" })], "daylight", room, { tilt: 16, lens: 75, zoom: 74, x: 20, y: -6 });
      // From the right, so that the shadow runs away from the words.
      return { ...set, lamps: set.lamps.map((lamp, index) => ({ ...lamp, angle: -lamp.angle, ...(index ? {} : { height: value, beam: room === "dark" ? 44 : lamp.beam }) })) };
    },
  },
  {
    id: "edge",
    look: "midnight",
    title: "Light from behind draws the edges",
    text: "Metal and glass show what stands around them. Two tall lamps behind the products draw a bright line down each side while the front stays dark. Bring them forward and the line grows into a surface.",
    picture: "A metal can and a glass bottle between two tall lamps",
    dial: { name: "Position of the lamps", unit: "°", min: 40, max: 155, start: 118 },
    set: (value, room) => {
      const set = staged([product("can", { id: "edge-can", x: -44, z: 26, finish: "metal" }), bottle({ id: "edge-bottle", x: 46, z: -18, finish: "glass", body: "#2C6E63" })], "midnight", room, { tilt: 8, lens: 90, zoom: 92, y: -2 });
      return { ...set, lamps: set.lamps.map((lamp, index) => ({ ...lamp, angle: index ? value : -value })) };
    },
  },
];
