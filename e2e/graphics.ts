// Two devices that a test computer without a graphics chip can play.
import type { Page } from "@playwright/test";

/** A browser without 3D. Everything but the live picture has to work in it just the same, and tests run quickly. */
export const withoutGraphics = (page: Page) =>
  page.addInitScript(() => {
    const open = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: object) {
      return kind.startsWith("webgl") ? null : open.call(this, kind, options);
    } as typeof open;
  });

/** A device that says it is a fast one, however long the drawing takes. */
export const withGraphics = (page: Page) =>
  page.addInitScript(() => {
    const open = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: object) {
      return open.call(this, kind, options && { ...options, failIfMajorPerformanceCaveat: false });
    } as typeof open;
    const read = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (name: number) {
      const value: unknown = read.call(this, name);
      return typeof value === "string" && /swiftshader/i.test(value) ? "A graphics chip" : value;
    };
    const now = performance.now.bind(performance);
    performance.now = () => now() / 40;
  });
