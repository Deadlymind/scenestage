import type { PointerEvent as Pressed } from "react";
import { expect, it } from "vitest";
import { arrow, drag } from "./drag";

/** A place to press on, and what is heard from there. */
function pressed(how: { button: number; isPrimary: boolean }) {
  const element = Object.assign(new EventTarget(), { setPointerCapture: () => undefined });
  const heard: string[] = [];
  drag({ ...how, currentTarget: element, pointerId: 1, clientX: 0, clientY: 0 } as unknown as Pressed<Element>, {
    onStart: () => heard.push("start"),
    onMove: (dx) => heard.push(`move ${dx}`),
    onEnd: (moved) => heard.push(moved ? "moved" : "clicked"),
  });
  const send = (type: string, clientX: number, pointerId = 1) => element.dispatchEvent(Object.assign(new Event(type), { pointerId, clientX, clientY: 0 }));
  return { heard, send };
}

it("follows one pointer until it is let go", () => {
  const { heard, send } = pressed({ button: 0, isPrimary: true });
  send("pointermove", 2);
  send("pointermove", 50, 2);
  send("pointermove", 6);
  send("pointerup", 6, 2);
  send("pointerup", 6);
  send("pointermove", 9);
  expect(heard).toEqual(["start", "move 6", "moved"]);
});

it("tells a click from a movement", () => {
  const { heard, send } = pressed({ button: 0, isPrimary: true });
  send("pointermove", 1);
  send("pointerup", 1);
  expect(heard).toEqual(["start", "clicked"]);
});

it("takes hold of nothing with the right button or a second finger", () => {
  for (const how of [
    { button: 2, isPrimary: true },
    { button: 0, isPrimary: false },
  ]) {
    const { heard, send } = pressed(how);
    send("pointermove", 40);
    send("pointerup", 40);
    expect(heard).toEqual([]);
  }
});

it("reads the arrow keys, with larger steps for Shift", () => {
  expect(arrow({ key: "ArrowUp", shiftKey: false }, 3, 15)).toEqual({ x: 0, y: 3 });
  expect(arrow({ key: "ArrowLeft", shiftKey: true }, 3, 15)).toEqual({ x: -15, y: 0 });
  expect(arrow({ key: "a", shiftKey: false })).toBeNull();
});
