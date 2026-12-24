"use client";
// Connects a canvas in the page with the studio. three.js is only fetched
// when the canvas comes near the screen; until then a still picture stands in.
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { hasChip } from "./chip";
import { StageError } from "./errors";
import type { Live, LiveState, Scene, Studio } from "./studio";

type Options = {
  goal?: number;
  /** On a device that waits: any movement of the mouse or press of a key is enough to begin. */
  alert?: boolean;
  onStudio?: (studio: Studio) => void;
};
type Saving = Navigator & { connection?: { saveData?: boolean } };
export type Staged = {
  /** "still" until the studio is asked for, "asleep" when it waits for a hand, "failed" when this device cannot draw it. */
  state: "still" | "asleep" | "failed" | LiveState;
  /** Why it failed, in words for the visitor. */
  trouble: string;
  /** Starts at once, for a visitor who touches the still picture. */
  begin: () => void;
};

/** Waits until the browser has nothing better to do. */
function whenIdle(work: () => void): () => void {
  if (typeof requestIdleCallback === "function") {
    const ticket = requestIdleCallback(work, { timeout: 1200 });
    return () => cancelIdleCallback(ticket);
  }
  const ticket = setTimeout(work, 250);
  return () => clearTimeout(ticket);
}

/** Who saves data, or has no graphics chip, keeps the still picture until they take hold of it. */
const waits = () => Boolean((navigator as Saving).connection?.saveData) || !hasChip();
const signs = ["pointermove", "pointerdown", "keydown"] as const;
/** A hand in the header wants another page, language or design. Warming up the lamps would only keep a slow device from that. */
const inHeader = ({ target }: Event) => target instanceof Element && target.closest(".rail") !== null;

export function useLive(canvas: RefObject<HTMLCanvasElement | null>, scene: Scene | null, { goal, alert, onStudio }: Options = {}): Staged {
  const [state, setState] = useState<Staged["state"]>("still");
  const [trouble, setTrouble] = useState("");
  const [wanted, setWanted] = useState(false);
  const live = useRef<Live | null>(null);
  const latest = useRef(scene);
  const met = useRef(onStudio);

  useEffect(() => {
    latest.current = scene;
    met.current = onStudio;
    live.current?.show(scene);
  }, [scene, onStudio]);

  const begin = useCallback(() => setWanted(true), []);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let cancel: () => void = () => undefined;
    const watcher = new IntersectionObserver(
      (entries) => {
        cancel();
        // While a page starts, several reports can arrive at once, and only the last one is true.
        if (entries[entries.length - 1].isIntersecting) cancel = whenIdle(() => (waits() ? setState((now) => (now === "still" ? "asleep" : now)) : begin()));
      },
      { rootMargin: "200px" },
    );
    watcher.observe(element);
    return () => {
      cancel();
      watcher.disconnect();
    };
  }, [canvas, begin]);

  useEffect(() => {
    if (state !== "asleep" || !alert) return;
    const stir = (event: Event) => {
      if (!inHeader(event)) begin();
    };
    for (const sign of signs) window.addEventListener(sign, stir, { passive: true });
    return () => {
      for (const sign of signs) window.removeEventListener(sign, stir);
    };
  }, [state, alert, begin]);

  useEffect(() => {
    if (!wanted) return;
    let active = true;
    const fail = (error: unknown) => {
      if (!active) return;
      setState("failed");
      setTrouble(error instanceof StageError ? error.message : "The 3D preview is unavailable. Reload the page to try again.");
    };
    setState("waiting");
    import("./studio")
      .then(({ studio }) => studio())
      .then((opened) => {
        const element = canvas.current;
        if (!active || !element) return;
        met.current?.(opened);
        live.current = opened.live(element, { goal, onState: setState, onError: fail });
        live.current.show(latest.current);
      })
      .catch(fail);
    return () => {
      active = false;
      live.current?.close();
      live.current = null;
    };
  }, [wanted, goal, canvas]);

  return { state, trouble, begin };
}
