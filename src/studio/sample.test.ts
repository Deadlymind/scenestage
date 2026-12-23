import { expect, it } from "vitest";
import { light } from "@/stage/looks";
import { readSet, type StageSet } from "@/stage/set";
import { changeCamera, changeLabel, changeLamp, keepAngle, removeProduct } from "./changes";
import { isSample, resembles, sample } from "./sample";

const plain = sample("arctic", "bright");

it("knows the sample again, in every look and after its way through the storage", () => {
  expect(isSample(plain)).toBe(true);
  expect(isSample(light(plain, "mint", "dark"))).toBe(true);
  expect(isSample(readSet(JSON.parse(JSON.stringify(plain))) as StageSet)).toBe(true);
  // A kept angle changes nothing in the picture.
  expect(isSample(keepAngle(plain, "Angle 1"))).toBe(true);
});

it("notices every change that the finished picture does not show", () => {
  for (const changed of [changeLabel(plain, "bottle", { title: "Shampoo" }), changeLamp(plain, "lamp-1", { angle: 10 }), changeCamera(plain, { turn: 40 }), removeProduct(plain, "can")]) expect(isSample(changed)).toBe(false);
});

it("lets the picture stand in for the same products under another light, but not for others", () => {
  expect(resembles(changeCamera(changeLamp(plain, "lamp-1", { angle: 10 }), { turn: 40 }))).toBe(true);
  expect(resembles(changeLabel(plain, "bottle", { title: "Shampoo" }))).toBe(false);
  expect(resembles(changeCamera(plain, { tilt: 60 }))).toBe(false);
  expect(resembles(changeCamera(plain, { format: "16:9" }))).toBe(false);
  expect(resembles({ ...plain, products: [] })).toBe(false);
});
