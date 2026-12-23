import { afterEach, expect, it, vi } from "vitest";
import { staged } from "./looks";
import { product } from "./set";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock("./stage");
  vi.doUnmock("./chip");
  vi.doUnmock("./files");
  vi.resetModules();
});

/** The studio with a stage that draws nothing: the test says when its exposures are finished. */
async function open(chip: boolean) {
  const device = { drawn: false, copies: 0 };
  class Stage {
    canvas = new EventTarget();
    largest = 4096;
    lost = false;
    signature = "always the same";
    count = 0;
    shadows() {}
    load() {
      this.count = 0;
    }
    async warm() {}
    expose() {
      this.count++;
    }
    finished() {
      device.drawn = false;
      return () => device.drawn;
    }
    develop() {
      device.copies++;
    }
  }
  vi.doMock("./stage", () => ({ Stage }));
  vi.doMock("./chip", () => ({ hasChip: () => chip }));
  vi.doMock("./files", () => ({ files: { onReady: () => undefined } }));
  let next: FrameRequestCallback | null = null;
  vi.stubGlobal("requestAnimationFrame", (work: FrameRequestCallback) => {
    next = work;
    return 1;
  });
  vi.stubGlobal("window", { devicePixelRatio: 1 });
  vi.stubGlobal("document", new EventTarget());
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private readonly tell: (entries: { isIntersecting: boolean }[]) => void) {}
      observe() {
        this.tell([{ isIntersecting: true }]);
      }
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const { Studio } = await import("./studio");
  const studio = new Studio({ display: "Display", text: "Text" });
  const states: string[] = [];
  const canvas = { width: 0, height: 0, clientWidth: 1200, clientHeight: 900, getContext: () => ({}) } as unknown as HTMLCanvasElement;
  const live = studio.live(canvas, { goal: 12, onState: (state) => states.push(state) });
  live.show({ set: staged([product("can")], "studio") });
  /** Lets the page draw this many frames. */
  const frames = async (count = 1) => {
    for (let frame = 0; frame < count; frame++) {
      const work = next;
      next = null;
      work?.(performance.now());
      await new Promise((resolve) => setTimeout(resolve));
    }
  };
  // The first frame only has the shaders translated.
  await frames();
  return { device, states, live, frames };
}

it("does not wait for a slow device to finish drawing", async () => {
  const { device, states, live, frames } = await open(false);
  await frames(5);
  // The exposures are ordered. Copying them now would hold up the page until they are drawn.
  expect(device.copies).toBe(0);
  expect(states).toEqual([]);
  device.drawn = true;
  await frames();
  expect(device.copies).toBe(1);
  expect(states).toEqual(["quick"]);

  // At rest it goes on until the picture is finished, and copies nothing before it is there.
  await new Promise((resolve) => setTimeout(resolve, 520));
  for (let round = 0; round < 60 && !live.done; round++) {
    await frames(2);
    const { copies } = device;
    await frames(2);
    expect(device.copies).toBe(copies);
    device.drawn = true;
    await frames();
  }
  expect(live.done).toBe(true);
  expect(states).toEqual(["quick", "fine"]);
});

it("does not call a picture finished when the set has changed while it was drawn", async () => {
  const { device, states, live, frames } = await open(false);
  await frames();
  device.drawn = true;
  await frames();
  await new Promise((resolve) => setTimeout(resolve, 160));
  await frames();
  const { copies } = device;
  live.show({ set: staged([product("mug")], "studio") });
  device.drawn = true;
  await frames();
  // What was ordered for the can is not shown any more. The mug is drawn next.
  expect(device.copies).toBe(copies);
  expect(live.dirty).toBe(true);
  await frames();
  expect(live.dirty).toBe(false);
  device.drawn = true;
  await frames();
  expect(device.copies).toBe(copies + 1);
  expect(states).toEqual(["quick"]);
});

it("copies at once where a graphics chip does the work, and nothing for a canvas that is gone", async () => {
  const quick = await open(true);
  await quick.frames();
  expect(quick.device.drawn).toBe(false);
  expect(quick.device.copies).toBe(1);

  const slow = await open(false);
  await slow.frames();
  slow.live.close();
  slow.device.drawn = true;
  await slow.frames(3);
  expect(slow.device.copies).toBe(0);
});
