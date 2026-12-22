// Pointer drags for lamps, products and knobs. The element keeps the pointer
// until it is let go, also outside of the window.
import type { PointerEvent as Pressed } from "react";

type Drag = {
  /** The hand has taken hold. Not called for the right button or a second finger. */
  onStart?: () => void;
  /** How far the pointer is from where it went down, in pixels. */
  onMove: (dx: number, dy: number, event: PointerEvent) => void;
  /** `moved` is false for a plain click. */
  onEnd?: (moved: boolean) => void;
};

export function drag(event: Pressed<Element>, { onStart, onMove, onEnd }: Drag): void {
  if (event.button !== 0 || !event.isPrimary) return;
  onStart?.();
  const element = event.currentTarget;
  const { pointerId, clientX, clientY } = event;
  let moved = false;
  const move = (next: Event) => {
    const now = next as PointerEvent;
    if (now.pointerId !== pointerId) return;
    const [dx, dy] = [now.clientX - clientX, now.clientY - clientY];
    // A hand is never quite still, so the first pixels do not count.
    if (!moved && Math.hypot(dx, dy) < 3) return;
    moved = true;
    onMove(dx, dy, now);
  };
  const end = (next: Event) => {
    if ((next as PointerEvent).pointerId !== pointerId) return;
    element.removeEventListener("pointermove", move);
    element.removeEventListener("pointerup", end);
    element.removeEventListener("pointercancel", end);
    onEnd?.(moved);
  };
  element.setPointerCapture(pointerId);
  element.addEventListener("pointermove", move);
  element.addEventListener("pointerup", end);
  element.addEventListener("pointercancel", end);
}

/** The step an arrow key stands for, or null. Shift makes it larger. */
export function arrow(event: { key: string; shiftKey: boolean }, step = 1, large = step * 5): { x: number; y: number } | null {
  const by = event.shiftKey ? large : step;
  switch (event.key) {
    case "ArrowLeft":
      return { x: -by, y: 0 };
    case "ArrowRight":
      return { x: by, y: 0 };
    case "ArrowUp":
      return { x: 0, y: by };
    case "ArrowDown":
      return { x: 0, y: -by };
    default:
      return null;
  }
}
