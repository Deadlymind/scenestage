// Shares one stage between all pictures on a page. While something moves,
// each picture is quick; as soon as it rests, it develops: more and more
// exposures are averaged until it is smooth. How much is done at a time
// depends on how fast this device turned out to be.
import { StageError } from "./errors";
import { files } from "./files";
import type { Place } from "./framing";
import { type Fonts, pageFonts } from "./label";
import type { StageSet } from "./set";
import { type Shot, Stage } from "./stage";

export type Scene = {
  set: StageSet;
  place?: Place;
  aspect?: number;
  heads?: boolean;
};
export type LiveState = "waiting" | "quick" | "fine";
type LiveOptions = { onState?: (state: LiveState) => void; onError?: (error: unknown) => void; goal?: number };

/** Most pixels a preview may have. */
const most = 2_400_000;
/** A preview may take this long per frame, in milliseconds. */
const patience = 34;

export class Live {
  scene: Scene | null = null;
  /** Something changed and the picture on the canvas is out of date. */
  dirty = false;
  done = false;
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
    this.goal = options.goal ?? 48;
    this.watcher = new IntersectionObserver(
      ([entry]) => {
        this.visible = entry.isIntersecting;
        if (this.visible) studio.wake();
      },
      { rootMargin: "80px" },
    );
    this.watcher.observe(canvas);
    this.ruler = new ResizeObserver(() => this.measure());
    this.ruler.observe(canvas);
    this.measure();
  }

  private measure(): void {
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return;
    const sharp = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(most / (clientWidth * clientHeight)));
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
    this.changed = performance.now();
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

const pause = (time = 0) => new Promise<void>((resolve) => setTimeout(resolve, time));

export class Studio {
  private readonly stage: Stage;
  private readonly lives = new Set<Live>();
  private readonly translated = new Set<string>();
  /** The preview whose picture is on the stage, and at which scale. */
  private current: { live: Live; scale: number } | null = null;
  private frame = 0;
  private held = 0;
  private waiting = false;
  private flight: { landed: () => boolean; since: number; work: number } | null = null;
  /** Millions of pixels this device exposes within the time of one frame. */
  private pace = 1.2;
  private measured = false;
  /** Exposures between two looks at the clock, while a finished picture is taken. */
  private batch = 1;

  constructor(private readonly fonts: Fonts) {
    this.stage = new Stage(files);
    this.stage.canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
    this.stage.canvas.addEventListener("webglcontextrestored", () => {
      this.translated.clear();
      this.current = null;
      for (const live of this.lives) live.touch();
    });
    files.onReady(() => {
      for (const live of this.lives) live.touch();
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
      this.learn(performance.now() - this.flight.since, this.flight.work);
      this.flight = null;
    }
    const live = this.next();
    if (!live) return;
    try {
      this.work(live);
    } catch (error) {
      // One broken picture must not stop the others.
      live.fail(error);
    }
    this.wake();
  };

  /** Finds out how much this device can do in a frame. */
  private learn(took: number, work: number): void {
    // The very first pictures also wait for shaders, which says nothing about speed.
    if (!this.measured) {
      this.measured = true;
      return;
    }
    if (took > patience * 1.3) this.pace = Math.max(0.03, Math.min(this.pace, (work * patience) / took));
    else if (work >= this.pace * 0.6) this.pace = Math.min(24, this.pace * 1.35);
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
      const scale = Math.min(1, Math.max(0.34, Math.sqrt(this.pace / size)));
      const count = Math.min(8, Math.max(1, Math.floor(this.pace / (size * scale * scale))));
      if (!this.put(live, scale)) return;
      live.dirty = false;
      this.expose(count, count, size * scale * scale);
      this.stage.develop(live.pen);
      live.report("quick");
      return;
    }
    // Fine: up to four frames of work at a time, because nothing moves any more.
    const scale = Math.min(1, Math.max(0.5, Math.sqrt((this.pace * 5) / size)));
    const each = size * scale * scale;
    const goal = Math.max(12, Math.min(live.goal, Math.ceil((this.pace / each) * 170)));
    if (this.current?.live !== live || this.current.scale !== scale) {
      // Another size means starting again. Wait a moment, in case the hand is still moving.
      if (this.current?.live === live && performance.now() - live.changed < 140) return;
      if (!this.put(live, scale)) return;
    }
    this.expose(Math.max(1, Math.min(goal - this.stage.count, Math.floor((this.pace * 1.4) / each))), goal, each);
    if (this.stage.count >= Math.min(8, goal)) this.stage.develop(live.pen);
    if (this.stage.count >= goal) {
      live.done = true;
      live.report("fine");
    }
  }

  private expose(count: number, total: number, size: number): void {
    const since = performance.now();
    for (let each = 0; each < count; each++) this.stage.expose(total);
    this.flight = { landed: this.stage.finished(), since, work: count * size };
  }

  private async landed(signal?: AbortSignal): Promise<void> {
    const arrived = this.stage.finished();
    while (!arrived()) {
      signal?.throwIfAborted();
      await pause(2);
    }
  }

  /** Exposures for a finished picture of this size: as many as look perfect, fewer where that would take longer than `patient` milliseconds. */
  exposures(width: number, height: number, best = 72, patient = 15_000): number {
    const each = ((width * height) / 1e6 / this.pace) * patience;
    return Math.round(Math.min(best, Math.max(Math.min(best, 20), patient / each)));
  }
  /** Whether this device draws fast enough for movements nobody asked for. */
  get swift(): boolean {
    return this.pace > 3;
  }
  /** The longest side a picture can have on this device. */
  get largest(): number {
    return Math.min(4096, this.stage.largest);
  }

  /** Runs work that needs the stage to itself. The previews wait. */
  async hold<T>(work: () => Promise<T>): Promise<T> {
    this.held++;
    try {
      while (this.waiting) await pause(8);
      await this.landed();
      this.flight = null;
      return await work();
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
