// Shares one stage between all pictures on a page. While something moves,
// each picture is quick: fewer exposures, and on a slow device fewer pixels
// and smaller shadow maps. As soon as it rests, it develops until every pixel
// of the screen is there and smooth. Then nothing is drawn until something
// changes. How much is done at a time depends on how fast this device is.
import { hasChip } from "./chip";
import { StageError } from "./errors";
import { files } from "./files";
import type { Place } from "./framing";
import { type Fonts, pageFonts } from "./label";
import { pause, turns } from "./pause";
import type { StageSet } from "./set";
import { type Shot, Stage } from "./stage";

export type Scene = {
  set: StageSet;
  place?: Place;
  aspect?: number;
  heads?: boolean;
};
/** Nothing to see yet, a first impression, or the finished picture of the set as it is now. */
export type LiveState = "waiting" | "quick" | "fine";
/** How a resting picture is taken: with which share of the pixels in each direction, and how many exposures in the end. */
type Plan = { scale: number; goal: number };
type LiveOptions = { onState?: (state: LiveState) => void; onError?: (error: unknown) => void; goal?: number };

/** Most pixels a preview may have, and on a device that has proved to be fast. */
const most = 2_400_000;
const mostWhenFast = 6_000_000;
/** A preview may take this long per frame, in milliseconds. */
const patience = 34;
/** What one exposure costs, in millions of pixels. The shadow maps before it cost about as much as half a million. */
const cost = (size: number) => size + 0.5;
/** Paces, in such millions per frame, below which a device counts as slow and above which as fast. */
const slow = 0.6;
const quickest = 7;

export class Live {
  scene: Scene | null = null;
  /** Something changed and the picture on the canvas is out of date. */
  dirty = false;
  done = false;
  plan: Plan | null = null;
  visible = false;
  changed = 0;
  state: LiveState = "waiting";
  readonly pen: CanvasRenderingContext2D;
  readonly goal: number;
  private readonly watcher: IntersectionObserver;
  private readonly ruler: ResizeObserver;

  constructor(
    private readonly studio: Studio,
    readonly canvas: HTMLCanvasElement,
    private readonly options: LiveOptions,
  ) {
    const pen = canvas.getContext("2d");
    if (!pen) throw new StageError("The 3D preview is unavailable. Reload the page to try again.");
    this.pen = pen;
    this.goal = options.goal ?? 28;
    this.watcher = new IntersectionObserver(
      (entries) => {
        this.visible = entries[entries.length - 1].isIntersecting;
        if (this.visible) studio.wake();
      },
      { rootMargin: "80px" },
    );
    this.watcher.observe(canvas);
    this.ruler = new ResizeObserver(() => this.measure());
    this.ruler.observe(canvas);
    this.measure();
  }

  /** Gives the canvas as many pixels as the screen has, up to what this device can take. */
  measure(): void {
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return;
    const sharp = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((this.studio.fast ? mostWhenFast : most) / (clientWidth * clientHeight)));
    const [width, height] = [Math.round(clientWidth * sharp), Math.round(clientHeight * sharp)];
    if (this.canvas.width === width && this.canvas.height === height) return;
    // Changing the size empties a canvas, so the old picture is laid back in until the new one is there.
    const old = this.state === "waiting" ? null : document.createElement("canvas");
    if (old) {
      old.width = this.canvas.width;
      old.height = this.canvas.height;
      old.getContext("2d")?.drawImage(this.canvas, 0, 0);
    }
    this.canvas.width = width;
    this.canvas.height = height;
    if (old) this.pen.drawImage(old, 0, 0, width, height);
    this.touch();
  }

  /** Marks the picture as out of date. */
  touch(): void {
    if (!this.scene) return;
    this.dirty = true;
    this.done = false;
    this.plan = null;
    this.changed = performance.now();
    if (this.state === "fine") this.report("quick");
    this.studio.wake();
  }

  show(scene: Scene | null): void {
    this.scene = scene;
    this.touch();
  }

  report(state: LiveState): void {
    if (state === this.state) return;
    this.state = state;
    this.options.onState?.(state);
  }

  fail(error: unknown): void {
    this.dirty = false;
    this.done = true;
    this.options.onError?.(error);
  }

  close(): void {
    this.watcher.disconnect();
    this.ruler.disconnect();
    this.scene = null;
    this.studio.leave(this);
  }
}

export type Taking = {
  width: number;
  height: number;
  /** How many exposures are averaged. */
  exposures: number;
  onProgress?: (share: number) => void;
  signal?: AbortSignal;
};

export class Studio {
  private readonly stage: Stage;
  private readonly lives = new Set<Live>();
  private readonly translated = new Set<string>();
  /** The preview whose picture is on the stage, and at which scale. */
  private current: { live: Live; scale: number } | null = null;
  private frame = 0;
  private held = 0;
  private readonly inTurn = turns();
  private waiting = false;
  /** Exposures on their way. `since` is when they were ordered, unless that says nothing about the speed of this device. */
  private flight: { landed: () => boolean; since: number | null; work: number } | null = null;
  /** What is done with them once they are drawn. */
  private due: { live: Live; work: () => void } | null = null;
  /** How much this device exposes within the time of one frame, see `cost`. */
  private pace = hasChip() ? 1.8 : 0.1;
  private measured = false;
  /** This device has enough strength for the finest screens. */
  fast = false;
  /** Exposures between two looks at the clock, while a finished picture is taken. */
  private batch = 1;

  constructor(private readonly fonts: Fonts) {
    this.stage = new Stage(files);
    this.stage.canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
    this.stage.canvas.addEventListener("webglcontextrestored", () => {
      this.translated.clear();
      this.current = null;
      this.due = null;
      for (const live of this.lives) live.touch();
    });
    files.onReady(() => {
      for (const live of this.lives) live.touch();
    });
    // A tab out of sight draws nothing. That pause must not look like a slow device.
    document.addEventListener("visibilitychange", () => {
      if (this.flight) this.flight.since = null;
    });
  }

  live(canvas: HTMLCanvasElement, options: LiveOptions = {}): Live {
    const live = new Live(this, canvas, options);
    this.lives.add(live);
    return live;
  }
  leave(live: Live): void {
    this.lives.delete(live);
    if (this.current?.live === live) this.current = null;
    if (this.due?.live === live) this.due = null;
  }

  wake(): void {
    if (this.frame || this.held || this.waiting) return;
    this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (): void => {
    this.frame = 0;
    if (this.held || this.waiting || this.stage.lost) return;
    if (this.flight) {
      if (!this.flight.landed()) {
        this.wake();
        return;
      }
      if (this.flight.since !== null) this.learn(performance.now() - this.flight.since, this.flight.work);
      this.flight = null;
    }
    const { due } = this;
    this.due = null;
    const live = due?.live ?? this.next();
    if (!live) return;
    try {
      if (due) due.work();
      else this.work(live);
    } catch (error) {
      // One broken picture must not stop the others.
      live.fail(error);
    }
    this.wake();
  };

  /**
   * Whatever needs the finished exposures, such as copying them into the page. A quick device has them within the same frame.
   * On a slow one the page would stand still until they are drawn, so it looks again in every frame and goes on meanwhile.
   */
  private finish(live: Live, work: () => void): void {
    if (this.pace < slow) this.due = { live, work };
    else work();
  }

  /** Finds out how much this device can do in a frame. */
  private learn(took: number, work: number): void {
    // The very first pictures also wait for shaders, which says nothing about speed.
    if (!this.measured) {
      this.measured = true;
      return;
    }
    if (took > patience * 1.3) this.pace = Math.max(0.03, Math.min(this.pace, (work * patience) / took));
    else if (work >= this.pace * 0.6) this.pace = Math.min(32, this.pace * 1.35);
    if (this.fast || this.pace < quickest) return;
    this.fast = true;
    for (const live of this.lives) live.measure();
  }

  private next(): Live | null {
    let best: Live | null = null;
    const rank = (live: Live) => (live.dirty ? 1e12 : this.current?.live === live ? 1e11 : 0) + live.changed;
    for (const live of this.lives) if (live.scene && live.visible && !live.done && (!best || rank(live) > rank(best))) best = live;
    return best;
  }

  private shot(live: Live, scale: number): Shot {
    const { set, place, aspect, heads } = live.scene as Scene;
    return { set, place, aspect, heads, width: Math.max(8, Math.round(live.canvas.width * scale)), height: Math.max(8, Math.round(live.canvas.height * scale)) };
  }

  /** Puts a picture on the stage. False while its shaders are still being translated. */
  private put(live: Live, scale: number): boolean {
    this.stage.load(this.shot(live, scale), this.fonts);
    this.current = { live, scale };
    const { signature } = this.stage;
    if (this.translated.has(signature)) return true;
    this.translated.add(signature);
    this.waiting = true;
    void this.stage
      .warm()
      .catch(() => undefined)
      .then(() => {
        this.waiting = false;
        this.measured = false;
        this.current = null;
        this.wake();
      });
    return false;
  }

  private work(live: Live): void {
    const size = (live.canvas.width * live.canvas.height) / 1e6;
    if (!size) return;
    if (live.dirty) {
      // Quick: as many exposures as fit into a frame, or fewer pixels if not even one does.
      const scale = Math.min(1, Math.max(0.34, Math.sqrt(Math.max(0, this.pace - cost(0)) / size)));
      const each = cost(size * scale * scale);
      const count = Math.min(8, Math.max(1, Math.floor(this.pace / each)));
      this.stage.shadows(this.pace < slow ? 512 : 1024);
      if (!this.put(live, scale)) return;
      live.dirty = false;
      this.expose(count, count, each);
      this.finish(live, () => {
        this.stage.develop(live.pen);
        live.report("quick");
      });
      return;
    }
    // Fine: more work at a time, because nothing moves any more. A slow device takes a
    // smaller picture first, and then one with every pixel of the screen. A fast one
    // goes on after the picture is good, until its softest shadows are smooth too.
    live.plan ??= this.plan(live, size, Math.max(0.5, Math.sqrt(Math.max(0, this.pace * 5 - cost(0)) / size)));
    const { scale, goal } = live.plan;
    const each = cost(size * scale * scale);
    if (this.current?.live !== live || this.current.scale !== scale) {
      // Another size means starting again. Wait a moment, in case the hand is still moving.
      if (performance.now() - live.changed < (scale === 1 && this.pace < slow ? 500 : 140)) return;
      this.stage.shadows(1024);
      if (!this.put(live, scale)) return;
    }
    this.expose(Math.max(1, Math.min(goal - this.stage.count, Math.floor((this.pace * 1.4) / each))), goal, each);
    this.finish(live, () => {
      // Something has changed since these were ordered. The next picture is on its way.
      if (live.dirty) return;
      if (this.stage.count >= Math.min(8, goal)) this.stage.develop(live.pen);
      if (scale === 1 && this.stage.count >= Math.min(live.goal, goal)) live.report("fine");
      if (this.stage.count < goal) return;
      if (scale < 1) live.plan = this.plan(live, size, 1);
      else live.done = true;
    });
  }

  private plan(live: Live, size: number, wanted: number): Plan {
    const scale = wanted < 0.9 ? wanted : 1;
    const best = this.swift ? Math.round(live.goal * 2.25) : live.goal;
    return { scale, goal: Math.max(12, Math.min(best, Math.ceil((this.pace / cost(size * scale * scale)) * 170))) };
  }

  private expose(count: number, total: number, each: number): void {
    const since = performance.now();
    for (let done = 0; done < count; done++) this.stage.expose(total);
    this.flight = { landed: this.stage.finished(), since, work: count * each };
  }

  private async landed(signal?: AbortSignal): Promise<void> {
    const arrived = this.stage.finished();
    while (!arrived()) {
      signal?.throwIfAborted();
      await pause(2);
    }
  }

  /**
   * Exposures for a finished picture of this size: as many as look perfect, and
   * fewer where that would take longer than `patient` milliseconds, but at least `least`.
   */
  exposures(width: number, height: number, best = 72, patient = 15_000, least = 12): number {
    const each = (cost((width * height) / 1e6) / this.pace) * patience;
    return Math.round(Math.min(best, Math.max(least, patient / each)));
  }
  /** Whether this device draws fast enough for movements nobody asked for. */
  get swift(): boolean {
    return this.pace > 4;
  }
  /** The longest side a picture can have on this device. */
  get largest(): number {
    return Math.min(4096, this.stage.largest);
  }

  /** Runs work that needs the stage to itself: one piece after another, while the previews wait. */
  async hold<T>(work: () => Promise<T>): Promise<T> {
    this.held++;
    try {
      return await this.inTurn(async () => {
        while (this.waiting) await pause(8);
        await this.landed();
        this.flight = null;
        this.due = null;
        return work();
      });
    } finally {
      this.held--;
      this.current = null;
      this.wake();
      for (const live of this.lives) if (!live.done) live.touch();
    }
  }

  /** Takes a finished picture of a scene. Call it inside `hold`. */
  async take(scene: Scene, { width, height, exposures, onProgress, signal }: Taking, onto?: HTMLCanvasElement): Promise<HTMLCanvasElement> {
    await files.ready(scene.set);
    signal?.throwIfAborted();
    this.stage.shadows(1024);
    this.stage.load({ ...scene, width, height }, this.fonts);
    if (!this.translated.has(this.stage.signature)) {
      this.translated.add(this.stage.signature);
      await this.stage.warm();
    }
    const size = (width * height) / 1e6;
    while (this.stage.count < exposures) {
      const since = performance.now();
      for (let each = 0; each < this.batch && this.stage.count < exposures; each++) this.stage.expose(exposures);
      await this.landed(signal);
      const took = performance.now() - since;
      if (!document.hidden) this.learn(took, this.batch * cost(size));
      if (took < 40) this.batch = Math.min(16, this.batch * 2);
      else if (took > 160) this.batch = Math.max(1, Math.floor(this.batch / 2));
      onProgress?.(this.stage.count / exposures);
      await pause();
      signal?.throwIfAborted();
    }
    const canvas = onto ?? document.createElement("canvas");
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const pen = canvas.getContext("2d");
    if (!pen || this.stage.lost) throw new StageError("The 3D preview is unavailable. Reload the page to try again.");
    this.stage.develop(pen);
    if (size > 6) this.stage.trim();
    return canvas;
  }
}

let opening: Promise<Studio> | null = null;
/** The studio of this page. It opens when the first stage comes into view. */
export function studio(): Promise<Studio> {
  opening ??= pageFonts().then((fonts) => new Studio(fonts));
  opening.catch(() => {
    opening = null;
  });
  return opening;
}
