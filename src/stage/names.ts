// What things are called. All of these are texts of the page, so they have translations.
import type { Backdrop, Finish, Floor, Kind, LampShape, Layout } from "./set";

export const kindNames: Record<Kind, string> = { bottle: "Bottle", can: "Can", box: "Box", phone: "Phone", book: "Book", mug: "Mug", camera: "Camera", headset: "Headset", vase: "Vase", model: "3D model" };
export const finishNames: Record<Finish, string> = { matt: "Matt", satin: "Satin", gloss: "Gloss", metal: "Metal", glass: "Glass" };
export const layoutNames: Record<Layout, string> = { stack: "Stacked", tower: "Upright", disc: "Round" };
export const lampNames: Record<LampShape, string> = { softbox: "Softbox", strip: "Strip light", round: "Round lamp", spot: "Spotlight" };
export const floorNames: Record<Floor["kind"], string> = { matt: "Matt", glossy: "Glossy", mirror: "Mirror" };
export const backdropNames: Record<Backdrop["kind"], string> = { paper: "Paper", fade: "Two colours", picture: "Picture", none: "Transparent" };

/** What the two painted parts of a product are called. */
export const partNames: Record<Kind, readonly [body: string, trim: string | null]> = {
  bottle: ["Bottle", "Cap"],
  can: ["Paint", null],
  box: ["Cardboard", null],
  phone: ["Back", "Frame"],
  book: ["Cover", "Paper"],
  mug: ["Outside", "Inside"],
  camera: ["Paint", null],
  headset: ["Paint", null],
  vase: ["Paint", null],
  model: ["Paint", null],
};

/** Colour filters as they come in the sample books of the makers. */
export const gels: readonly (readonly [colour: string, name: string])[] = [
  ["#FFFFFF", "White"],
  ["#FFD9A8", "Warm white"],
  ["#D6E6FF", "Cool white"],
  ["#FFB13D", "Amber"],
  ["#F0641E", "Orange"],
  ["#D21F2B", "Red"],
  ["#C2185B", "Magenta"],
  ["#7A35C8", "Violet"],
  ["#1E5BB8", "Blue"],
  ["#1FA6B8", "Cyan"],
  ["#2F9E5B", "Green"],
];
