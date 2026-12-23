// The main journeys through the studio.
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { type Download, expect, type Locator, type Page, test } from "@playwright/test";
import { withoutGraphics } from "./graphics";
import { glb, png, type Sample } from "./samples";
import { overflow, report, settle, shoot, sizes, watch } from "./site";

// The test computer has no graphics chip, so a picture takes a while. Only the tests that need
// one wait for it. The others switch 3D off: they are quick, and show that the rest works without.
test.describe.configure({ timeout: 300_000 });
test.use({ actionTimeout: 60_000 });
const patient = { timeout: 200_000 };

/** Opens the studio and waits until the set is on the table. */
async function enter(page: Page, address = "/editor/"): Promise<void> {
  await page.goto(address);
  await expect(page.locator(".studio")).toHaveAttribute("data-open", "true");
}
const stage = (page: Page) => page.locator(".viewfinder-stage");
/** Moves the mouse, which wakes the stage, and waits for the finished picture. */
async function develop(page: Page): Promise<void> {
  await page.mouse.move(400, 300);
  await expect(stage(page)).toHaveAttribute("data-state", "fine", patient);
}
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true }).click();
const panel = (page: Page) => page.getByRole("tabpanel");
const field = (page: Page, name: string) => panel(page).getByRole("textbox", { name, exact: true });
const number = (page: Page, name: string) => panel(page).getByRole("spinbutton", { name, exact: true });

/** Presses something that saves a file, and gives back its name and content. */
async function saved(page: Page, press: () => Promise<void>): Promise<{ name: string; bytes: Buffer }> {
  const [download]: [Download, void] = await Promise.all([page.waitForEvent("download", patient), press()]);
  return { name: download.suggestedFilename(), bytes: readFileSync(await download.path()) };
}
const pngSize = (bytes: Buffer) => {
  expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
};
/** Sets the size through the sheet above the desk, where that is not open anyway. */
async function choose(page: Page, kind: string, size: string): Promise<void> {
  const more = page.getByRole("button", { name: /^File type and size/ });
  const hidden = await more.isVisible();
  if (hidden) await more.click();
  await page.getByRole("combobox", { name: "File type" }).selectOption({ label: kind });
  await page.getByRole("combobox", { name: "Longest side" }).selectOption({ label: size });
  if (hidden) await page.keyboard.press("Escape");
}
const shutter = (page: Page): Locator => page.getByRole("button", { name: "Take the picture" });
/** Puts sets and files into the browser, as an earlier visit or another page leaves them there. */
const leave = (page: Page, drafts: Record<string, unknown>, files: Record<string, Sample> = {}): Promise<void> =>
  page.evaluate(
    async ([drafts, files]) => {
      const blobs = files.map(({ key, name, type, data }) => [key, { name, blob: new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))], { type }) }] as const);
      await new Promise<void>((done, failed) => {
        const open = indexedDB.open("loadout", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("drafts");
        open.onerror = () => failed(open.error);
        open.onsuccess = () => {
          const work = open.result.transaction("drafts", "readwrite");
          for (const [key, value] of [...Object.entries(drafts), ...blobs]) work.objectStore("drafts").put(value, key);
          work.onerror = () => failed(work.error);
          work.oncomplete = () => done(open.result.close());
        };
      });
    },
    [drafts, Object.entries(files).map(([key, { name, mimeType: type, buffer }]) => ({ key, name, type, data: buffer.toString("base64") }))] as const,
  );

test("wakes the studio on the home page, lights the set with the keyboard and takes it along", async ({ page }) => {
  const problems = watch(page);
  await page.setViewportSize(sizes.desktop);
  await page.goto("/");
  // Without a graphics chip the finished picture stays until somebody reaches for a lamp.
  const picture = page.locator(".hero-picture");
  await expect(picture).toHaveAttribute("data-state", "asleep");
  await expect(page.getByText("Take hold of a lamp, and the studio switches on.")).toBeVisible();
  const lamp = page.getByRole("slider", { name: "Round lamp" });
  const started = Date.now();
  await lamp.hover();
  await expect(page.getByText("The lamps are warming up.")).toBeVisible();
  await expect(picture).toHaveAttribute("data-state", "fine", patient);
  report("engine", { "milliseconds until the first finished picture": Date.now() - started });
  await expect(page.getByText("Drag a lamp, or turn the products.")).toBeVisible();
  await shoot(page, "home-live");

  await lamp.focus();
  const before = Number(await lamp.getAttribute("aria-valuenow"));
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(lamp).toHaveAttribute("aria-valuenow", String(before - 18));
  await page.getByRole("slider", { name: "Turn the products" }).focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.getByRole("radio", { name: "Plum" }).first().focus();
  await page.keyboard.press("Space");
  await expect(page.locator("html")).toHaveAttribute("data-look", "plum");
  await shutter(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".print img")).toBeVisible(patient);
  await shoot(page, "home-print");
  const { bytes } = await saved(page, () => page.getByRole("button", { name: "Download PNG" }).click());
  const { width, height } = pngSize(bytes);
  expect(width).toBe(height);
  expect(width).toBeGreaterThanOrEqual(1200);

  await page.getByRole("link", { name: "Open this set in the studio" }).click();
  await expect(page.locator(".studio")).toHaveAttribute("data-open", "true", patient);
  await expect(page.locator("html")).toHaveAttribute("data-look", "plum");
  await tab(page, "Camera");
  await expect(number(page, "Orbit")).toHaveValue("15");
  expect(problems).toEqual([]);
});

test("opens with a set, changes the label, undoes it, takes the picture and finds everything again", async ({ page }) => {
  const problems = watch(page);
  await page.setViewportSize(sizes.desktop);
  await enter(page);
  await expect(stage(page)).toHaveAttribute("data-state", "asleep");
  await expect(page.locator(".poster")).toBeVisible();
  // Somebody who reaches for the header wants another page, language or design: the lamps stay off, or that would take longer.
  const theme = page.getByRole("button", { name: "Toggle theme" });
  await theme.hover();
  await theme.press("Shift");
  await page.waitForTimeout(400);
  await expect(stage(page)).toHaveAttribute("data-state", "asleep");
  const title = field(page, "Name");
  const first = await title.inputValue();
  await title.fill("Lather");
  await title.blur();
  // As long as the picture of the sample stands there, it says so.
  const why = page.locator(".viewfinder > .why");
  await expect(why).toHaveText("This is still the picture of the sample. Your changes appear as soon as the lamps are warm.");
  await shoot(page, "studio-sample");
  await develop(page);
  await expect(why).toHaveText("");
  await shoot(page, "studio");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(title).toHaveValue(first);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(title).toHaveValue("Lather");

  await choose(page, "PNG", "800 px");
  const picture = await saved(page, () => shutter(page).click());
  expect(pngSize(picture.bytes)).toEqual({ width: 800, height: 800 });
  expect(picture.name).toMatch(/800x800\.png$/);

  await choose(page, "WebP", "1600 px");
  await expect(page.getByText("Kept in this browser")).toBeVisible();
  await page.waitForTimeout(900);
  await page.reload();
  await expect(page.locator(".studio")).toHaveAttribute("data-open", "true");
  await page.getByRole("button", { name: "Bottle", exact: true }).first().click();
  await expect(title).toHaveValue("Lather");
  await expect(page.locator(".poster")).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "File type" })).toHaveValue("webp");
  expect(problems).toEqual([]);
});

test("changes the paper, and takes a picture with none at all", async ({ page, context }) => {
  await page.setViewportSize(sizes.desktop);
  await enter(page);
  await tab(page, "Paper");
  await panel(page).getByRole("radio", { name: "Two colours" }).check({ force: true });
  await develop(page);
  await shoot(page, "studio-fade");
  await panel(page).getByRole("radio", { name: "Transparent" }).check({ force: true });
  await choose(page, "WebP", "800 px");
  await develop(page);
  await shoot(page, "studio-transparent");
  const { bytes } = await saved(page, () => page.keyboard.press("ControlOrMeta+s"));
  expect(bytes.subarray(8, 12).toString()).toBe("WEBP");
  // The corner of the picture has to be empty.
  const alpha = await page.evaluate(async (data) => {
    const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))]));
    const canvas = document.createElement("canvas");
    canvas.width = picture.width;
    canvas.height = picture.height;
    const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
    pen.drawImage(picture, 0, 0);
    return { size: picture.width, corner: pen.getImageData(2, 2, 1, 1).data[3], middle: pen.getImageData(picture.width / 2, picture.height / 2, 1, 1).data[3] };
  }, bytes.toString("base64"));
  expect(alpha).toEqual({ size: 800, corner: 0, middle: 255 });

  // The clipboard always gets a PNG. Meanwhile the shutter shows how far it is.
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.keyboard.press("ControlOrMeta+Shift+c");
  await expect(page.getByRole("button", { name: "Developing" })).toBeVisible();
  await expect(page.getByText("Copied the picture")).toBeVisible(patient);
  const copied = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    const picture = await createImageBitmap(await item.getType("image/png"));
    return [picture.width, picture.height];
  });
  expect(copied).toEqual([800, 800]);
});

test("keeps prints whole and paper under everything when the camera stands far away", async ({ page }) => {
  await page.setViewportSize(sizes.desktop);
  // Six mugs in a row, from the front and with the longest lens: the camera is 6 m away. Every print is a dark disc without words.
  const label = { art: "words", title: "", line: "", layout: "disc", ink: "#12242B", paper: "#F6F4EE" };
  const products = [0, 1, 2, 3, 4, 5].map((at) => ({ id: `mug${at}`, kind: "mug", x: (at - 2.5) * 135, z: 0, turn: 0, dims: { height: 94, width: 82 }, label }));
  const lamps = [{ id: "a", shape: "softbox", angle: -40, height: 45, distance: 1100, power: 100, size: 700, colour: "#FFFFFF", beam: 140 }];
  const camera = { turn: 0, tilt: 0, zoom: 100, x: 0, y: 0, lens: 135, stop: 0, kelvin: 6500, exposure: 0, format: "1:1" };
  const set = { look: "studio", room: "bright", products, lamps, fill: 60, backdrop: { kind: "paper", paper: "#BFD9DB", light: 60 }, floor: { kind: "matt", shadows: true }, camera, angles: [] };
  await page.goto("/privacy/");
  await leave(page, { "scenestage-handover": { set } });
  await enter(page);
  await choose(page, "PNG", "800 px");
  await page.mouse.move(400, 300);
  await expect(shutter(page)).not.toHaveAttribute("aria-disabled", "true", patient);
  const { bytes } = await saved(page, () => shutter(page).click());
  expect(pngSize(bytes)).toEqual({ width: 800, height: 800 });
  const seen = await page.evaluate(async (data) => {
    const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))]));
    const canvas = document.createElement("canvas");
    canvas.width = picture.width;
    canvas.height = picture.height;
    const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
    pen.drawImage(picture, 0, 0);
    const line = (y: number) => {
      const { data: values } = pen.getImageData(0, y, canvas.width, 1);
      return Array.from({ length: canvas.width }, (_, x) => Math.max(values[x * 4], values[x * 4 + 1], values[x * 4 + 2]));
    };
    /** Dark pieces from the left to the right. */
    const pieces = (values: number[]) => values.filter((value, x) => value < 90 && !(values[x - 1] < 90)).length;
    return { prints: [380, 388, 396, 404, 412].map((y) => pieces(line(y))), lowest: Math.min(...line(canvas.height - 1)) };
  }, bytes.toString("base64"));
  // Print and mug are so close to each other that they showed through one another in stripes: 17 to 20 pieces.
  expect(seen.prints).toEqual([6, 6, 6, 6, 6]);
  // The paper ended before the lower edge of the picture, and below it was black.
  expect(seen.lowest).toBeGreaterThan(120);
});

test("takes a model and a picture, and has both after reloading", async ({ page }) => {
  await page.setViewportSize(sizes.desktop);
  await enter(page);
  const input = page.locator('input[type="file"]').first();
  const label = png(600, 400, (x, y) => (Math.hypot(x - 300, y - 200) < 150 ? [255, 210, 40, 255] : [194, 24, 91, 255]), "label.png");
  await input.setInputFiles(label);
  await expect(panel(page).getByRole("radio", { name: "Picture" })).toBeChecked();
  await expect(panel(page).locator(".label-sheet")).toBeVisible();
  await panel(page).locator(".label-sheet").focus();
  await page.keyboard.press("Shift+ArrowUp");
  await expect(panel(page).getByRole("spinbutton", { name: "Down" })).toHaveValue("-10");
  await develop(page);
  await shoot(page, "studio-label");

  await input.setInputFiles(glb());
  await expect(panel(page).getByRole("heading", { name: "cube" })).toBeVisible();
  await expect(panel(page)).toContainText("12 triangles");
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.locator(".studio")).toHaveAttribute("data-open", "true");
  await page.getByRole("button", { name: "cube", exact: true }).click();
  await expect(panel(page)).toContainText("12 triangles", patient);
  await page.getByRole("button", { name: "Bottle", exact: true }).first().click();
  await expect(panel(page).getByRole("radio", { name: "Picture" })).toBeChecked();
});

test.describe("on a phone", () => {
  test.use({ viewport: sizes.phone, hasTouch: true, isMobile: true });
  test("does the whole job", async ({ page }) => {
    const problems = watch(page);
    await enter(page);
    await field(page, "Name").fill("Rinse");
    await tab(page, "Light");
    await page.getByRole("radio", { name: "Mint" }).check({ force: true });
    await expect(page.locator("html")).toHaveAttribute("data-look", "mint");
    await tab(page, "Paper");
    await tab(page, "Camera");
    await page.getByRole("button", { name: "Keep this angle" }).click();
    await expect(page.locator(".angle .stage")).toHaveAttribute("data-state", "fine", patient);
    await expect(stage(page)).toHaveAttribute("data-state", "fine", patient);
    await shoot(page, "studio-phone-camera");
    await page.getByRole("button", { name: /^File type and size/ }).click();
    await page.getByRole("combobox", { name: "File type" }).selectOption({ label: "JPEG" });
    await page.getByRole("combobox", { name: "Longest side" }).selectOption({ label: "800 px" });
    await shoot(page, "studio-phone-output");
    await page.keyboard.press("Escape");
    const { bytes, name } = await saved(page, () => shutter(page).click());
    expect(bytes.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    expect(name).toMatch(/800x800\.jpg$/);
    await page.getByRole("button", { name: /^File type and size/ }).click();
    await page.getByRole("button", { name: "Shot list" }).click();
    await shoot(page, "studio-phone-list");
    expect(await overflow(page)).toEqual([]);
    await page.getByRole("button", { name: "Close" }).first().click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.locator(".studio")).toHaveAttribute("data-open", "true");
    await page.getByRole("button", { name: "Bottle", exact: true }).first().click();
    await expect(field(page, "Name")).toHaveValue("Rinse");
    expect(problems).toEqual([]);
  });
});

test("makes a 360° page that turns on its own", async ({ page, context }) => {
  await page.setViewportSize(sizes.desktop);
  await enter(page);
  await page.getByRole("button", { name: "360° page" }).first().click();
  const dialog = page.getByRole("dialog", { name: "360° page" });
  await dialog.getByRole("radio", { name: "12" }).check({ force: true });
  await dialog.getByRole("textbox", { name: "Title" }).fill("Soap & <Fizz>");
  await expect(dialog.locator(".turn-preview .stage")).toHaveAttribute("data-state", "fine", patient);
  await shoot(page, "studio-page");
  const made = await saved(page, () => dialog.getByRole("button", { name: "Make the page" }).click());
  expect(made.name).toMatch(/\.html$/);
  const viewer = await context.newPage();
  const problems = watch(viewer);
  await viewer.setContent(made.bytes.toString("utf8"));
  await expect(viewer).toHaveTitle("Soap & <Fizz>");
  const slider = viewer.getByRole("slider");
  await expect(slider).toHaveAttribute("max", "11");
  const source = await viewer.locator("img").getAttribute("src");
  await viewer.locator("#turn").press("ArrowRight");
  await expect(slider).toHaveValue("1");
  expect(await viewer.locator("img").getAttribute("src")).not.toBe(source);
  expect(await viewer.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(840);
  await shoot(viewer, "viewer");
  expect(problems).toEqual([]);
});

test("films a turn that a browser can play", async ({ page }) => {
  test.setTimeout(480_000);
  await page.setViewportSize(sizes.desktop);
  await enter(page);
  await page.getByRole("button", { name: "Film", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Film the turn" });
  await dialog.getByRole("spinbutton", { name: "Length" }).fill("2");
  await dialog.getByRole("radio", { name: "480 px" }).check({ force: true });
  await dialog.getByRole("radio", { name: "24" }).check({ force: true });
  await expect(dialog).toContainText("48 pictures of 480 × 480 px");
  // A way out first, then the whole film.
  const make = dialog.getByRole("button", { name: "Make the film" });
  await make.click();
  await expect(dialog.getByRole("progressbar")).toBeVisible();
  await shoot(page, "studio-film");
  // Neither Escape nor a click beside it throws the film away, and nobody changes the order while it is worked off.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.mouse.click(8, 450);
  await dialog.evaluate((element: HTMLDialogElement) => element.close());
  await expect(dialog.getByRole("progressbar")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeDisabled();
  await expect(dialog.getByRole("spinbutton", { name: "Length" })).toBeDisabled();
  await expect(dialog.getByRole("radio", { name: "720 px" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(make).toBeEnabled(patient);
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 420_000 }), make.click()]);
  expect(download.suggestedFilename()).toMatch(/480x480\.webm$/);
  const bytes = readFileSync(await download.path());
  expect(bytes.subarray(0, 4)).toEqual(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  const film = await page.evaluate(async (data) => {
    const video = document.createElement("video");
    video.muted = true;
    video.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))], { type: "video/webm" }));
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve;
      video.onerror = () => reject(new Error(video.error?.message));
    });
    return { width: video.videoWidth, height: video.videoHeight, seconds: Math.round(video.duration * 10) / 10 };
  }, bytes.toString("base64"));
  expect(film).toEqual({ width: 480, height: 480, seconds: 2 });
});

test("takes a shot list into one ZIP", async ({ page }) => {
  await page.setViewportSize(sizes.desktop);
  await enter(page);
  await page.locator(".viewfinder").focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.getByRole("button", { name: "Keep this angle" }).click();
  await expect(page.getByRole("button", { name: "Angle 1", exact: true })).toHaveAttribute("aria-pressed", "true");
  // Seen from somewhere else, the present view is a picture of its own.
  await page.locator(".viewfinder").press("ArrowRight");
  await expect(page.getByRole("button", { name: "Angle 1", exact: true })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Shot list" }).click();
  const dialog = page.getByRole("dialog", { name: "Shot list" });
  await dialog.getByRole("textbox", { name: "Name of the angle" }).fill("From the left/right");
  await dialog.getByRole("checkbox", { name: "Banner" }).uncheck();
  for (const [index, size] of ["400", "320"].entries()) {
    const long = dialog.getByRole("spinbutton", { name: "Longest side" }).nth(index);
    await long.fill(size);
    await long.blur();
  }
  await expect(dialog).toContainText("4 pictures in one ZIP file");
  await shoot(page, "studio-list");
  const { bytes, name } = await saved(page, () => dialog.getByRole("button", { name: "Take them all" }).click());
  expect(name).toMatch(/\.zip$/);
  const text = bytes.toString("latin1");
  expect(bytes.readUInt16LE(bytes.length - 12)).toBe(5);
  for (const part of ["From the left right - Shop 400x400.jpg", "As it is now - Story 180x320.jpg", "Lighting plan.svg"]) expect(text).toContain(part);
  await expect(page.getByRole("button", { name: "From the left/right", exact: true })).toBeVisible();
  await expect(page.locator(".angle .stage")).toHaveAttribute("data-state", "fine", patient);
  await expect(stage(page)).toHaveAttribute("data-state", "fine", patient);
  await shoot(page, "studio-angle");
});

test.describe("without 3D", () => {
  test.describe.configure({ timeout: 90_000 });
  test.beforeEach(async ({ page }) => {
    await withoutGraphics(page);
    await page.setViewportSize(sizes.desktop);
  });

  test("the home page keeps its finished picture and says what is missing", async ({ page }) => {
    const problems = watch(page);
    await page.goto("/");
    await expect(page.locator(".hero-picture")).toHaveAttribute("data-state", "asleep");
    await page.getByRole("slider", { name: "Round lamp" }).focus();
    await expect(page.locator(".hero-hint")).toHaveText("WebGL 2 is unavailable. Turn on hardware acceleration in your browser.");
    await expect(shutter(page)).toBeDisabled();
    await expect(page.getByRole("slider", { name: "Round lamp" })).toHaveCount(0);
    await shoot(page, "home-without-3d");
    await page.getByRole("slider", { name: "Turntable" }).press("ArrowRight");
    await expect(page.locator(".turntable .why")).toHaveText("WebGL 2 is unavailable. Turn on hardware acceleration in your browser.");
    await page.getByRole("radio", { name: "Midnight" }).first().check({ force: true });
    await expect(page.locator("html")).toHaveAttribute("data-look", "midnight");
    expect(problems).toEqual([]);
  });

  test("takes a model from the home page into the studio", async ({ page }) => {
    await page.goto("/");
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Open GLB" }).click()]);
    await chooser.setFiles(glb());
    await expect(page.locator(".studio")).toHaveAttribute("data-open", "true");
    await page.getByRole("button", { name: "cube", exact: true }).click();
    await expect(panel(page)).toContainText("12 triangles");
  });

  test("works in a browser that stores nothing", async ({ page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException("not here", "SecurityError");
      };
    });
    await page.goto("/");
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Open GLB" }).click()]);
    await chooser.setFiles(glb());
    await expect(page.locator(".studio")).toHaveAttribute("data-open", "true");
    await page.getByRole("button", { name: "cube", exact: true }).click();
    await expect(panel(page)).toContainText("12 triangles");
    await expect(page.getByText("This browser keeps no drafts. Save your pictures before you leave.")).toBeVisible();
    await page.locator('input[type="file"]').first().setInputFiles(png(40, 30, () => [194, 24, 91, 255], "label.png"));
    await expect(page.getByText("This browser could not keep the file.")).toBeVisible();
  });

  test("takes a lesson from the guide into the studio", async ({ page }) => {
    await page.goto("/guide/");
    const lesson = page.locator('[data-lesson="soft"]');
    await lesson.getByRole("slider", { name: "Size of the lamp" }).press("ArrowLeft");
    await expect(lesson.getByRole("spinbutton", { name: "Size of the lamp" })).toHaveValue("109");
    await expect(lesson.locator(".why")).toHaveText("WebGL 2 is unavailable. Turn on hardware acceleration in your browser.");
    await lesson.getByRole("link", { name: "Open this set in the studio" }).click();
    await expect(page.locator(".studio")).toHaveAttribute("data-open", "true");
    await tab(page, "Light");
    await expect(number(page, "Size")).toHaveValue("109");
  });

  test("brings the last set back when another one came from the guide", async ({ page }) => {
    await enter(page);
    await field(page, "Name").fill("Before");
    await expect(page.getByText("Kept in this browser")).toBeVisible();
    await page.goto("/guide/");
    await page.locator('[data-lesson="soft"]').getByRole("link", { name: "Open this set in the studio" }).click();
    await expect(page.getByText("The set from the other page is on the table.")).toBeVisible();
    // A change in between: the way back leads to the old set, and not just to the step before.
    await page.getByRole("radio", { name: "Mint" }).first().check({ force: true });
    await expect(page.locator("html")).toHaveAttribute("data-look", "mint");
    await page.getByRole("button", { name: "Bring it back" }).click();
    await page.getByRole("button", { name: "Bottle", exact: true }).first().click();
    await expect(field(page, "Name")).toHaveValue("Before");
  });

  test("opens the work that somebody left here on 22 December 2026", async ({ page }) => {
    const problems = watch(page);
    // This design went online on that day, and its own code has written this file. Two of the lamps have the same id: a fault it had.
    const { local, drafts } = JSON.parse(readFileSync("e2e/work-2026-12-22.json", "utf8"));
    await page.goto("/privacy/");
    await page.evaluate(
      (kept) => {
        for (const [key, value] of kept) localStorage.setItem(key, value);
      },
      Object.entries(local as Record<string, string>),
    );
    await leave(page, drafts, { "scenestage-file-badge": png(60, 40, () => [194, 24, 91, 255], "badge.png"), "scenestage-file-solid": glb() });
    await enter(page);
    await expect(page.locator("html")).toHaveAttribute("data-look", "plum");
    const tile = (name: string) => panel(page).getByRole("button", { name, exact: true }).first();
    const reads = async (values: Record<string, string>) => {
      for (const [name, value] of Object.entries(values)) await expect(number(page, name).first(), name).toHaveValue(value);
    };

    await tile("Bottle").click();
    await expect(field(page, "Name")).toHaveValue("Sea mud");
    await expect(field(page, "Small print")).toHaveValue("Not for eating.");
    await reads({ Height: "210", Diameter: "74", Neck: "27", Shoulder: "34" });
    await expect(panel(page).getByRole("radio", { name: "Glass" })).toBeChecked();
    await tile("Mug").click();
    await expect(panel(page).getByRole("radio", { name: "Picture" })).toBeChecked();
    await expect(panel(page).locator(".label-sheet")).toBeVisible();
    await reads({ Size: "60", Turn: "15", Sideways: "12", Down: "-8", Height: "94", Forward: "20" });
    await tile("cube").click();
    await expect(panel(page)).toContainText("12 triangles");
    await expect(panel(page).getByRole("switch", { name: "Material tint" })).toBeChecked();
    await reads({ "Longest side": "90" });

    await tab(page, "Light");
    const lamps = panel(page).locator(".tiles .tile:not(.tile-add)");
    await expect(lamps).toHaveCount(3);
    for (const [at, values] of [{ Power: "112", Distance: "180" }, { Power: "210", Distance: "62" }, { Power: "180", Distance: "90" }].entries()) {
      await lamps.nth(at).click();
      await expect(panel(page).locator(".tile[aria-pressed=true]")).toHaveCount(1);
      await reads(values);
    }
    await tab(page, "Paper");
    await expect(panel(page).getByRole("radio", { name: "Two colours" })).toBeChecked();
    await expect(panel(page).getByRole("radio", { name: "Mirror" })).toBeChecked();
    await reads({ "Backdrop angle": "30" });
    await tab(page, "Camera");
    await expect(panel(page).getByRole("radio", { name: "4:5" })).toBeChecked();
    await expect(panel(page).getByRole("combobox", { name: "Depth of field" })).toHaveValue("2.8");
    await reads({ Orbit: "335", Elevation: "8", Zoom: "90", "Horizontal offset": "6", "Vertical offset": "-4", "Focal length": "105", Brightness: "0.3" });
    await page.getByRole("button", { name: "From above", exact: true }).click();
    await reads({ Orbit: "40", Elevation: "90", Zoom: "110", "Focal length": "85" });

    await expect(page.getByRole("combobox", { name: "File type" })).toHaveValue("webp");
    await expect(page.getByRole("combobox", { name: "Longest side" })).toHaveValue("1600");
    await page.getByRole("button", { name: "Shot list" }).click();
    const list = page.getByRole("dialog", { name: "Shot list" });
    await expect(list.getByRole("checkbox", { name: "From above" })).toBeChecked();
    await expect(list.getByRole("checkbox", { name: "Shop" })).toBeChecked();
    await expect(list.getByRole("checkbox", { name: "Story" })).not.toBeChecked();
    await expect(list.getByRole("checkbox", { name: "Newsletter" })).toBeChecked();
    await expect(list.getByRole("spinbutton", { name: "Longest side" }).nth(2)).toHaveValue("1200");
    await shoot(page, "studio-december");
    expect(problems).toEqual([]);
  });

  test("builds, copies, moves and removes products", async ({ page }) => {
    await enter(page);
    const tiles = panel(page).locator(".tiles .tile:not(.tile-add)");
    await expect(tiles).toHaveCount(3);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await shoot(page, "studio-add");
    await page.locator("#add-product").getByRole("button", { name: "Mug" }).click();
    await expect(tiles).toHaveCount(4);
    // The finished picture shows the sample, which this is no longer.
    await expect(page.locator(".poster")).toHaveCount(0);
    await number(page, "Height").fill("130");
    await number(page, "Height").press("Enter");
    await expect(panel(page).getByRole("slider", { name: "Height" })).toHaveValue("130");
    // Nonsense is put right when the field is left.
    await number(page, "Diameter").fill("9999");
    await number(page, "Diameter").blur();
    await expect(number(page, "Diameter")).toHaveValue("120");
    await panel(page).getByRole("button", { name: "Copy" }).click();
    await expect(tiles).toHaveCount(5);

    const mug = page.getByRole("button", { name: /^Mug on the table/ }).first();
    await mug.focus();
    const before = await number(page, "Sideways").inputValue();
    await page.keyboard.press("Shift+ArrowRight");
    await expect(number(page, "Sideways")).not.toHaveValue(before);

    await page.locator(".viewfinder").focus();
    await page.keyboard.press("Delete");
    await expect(tiles).toHaveCount(4);
    await page.getByRole("button", { name: "Undo", exact: true }).last().click();
    await expect(tiles).toHaveCount(5);
  });

  test("moves lamps on the plan and changes gels", async ({ page }) => {
    await enter(page);
    const lamp = page.getByRole("slider", { name: "Softbox 1" });
    const box = await lamp.boundingBox();
    if (!box) throw new Error("the lamp is not on the plan");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 120, box.y - 30, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByRole("tab", { name: "Light" })).toHaveAttribute("aria-selected", "true");
    const angle = Number(await lamp.getAttribute("aria-valuenow"));
    expect(Math.abs(angle + 58)).toBeGreaterThan(20);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(lamp).toHaveAttribute("aria-valuenow", "-58");
    await panel(page).getByRole("button", { name: "Cyan" }).click();
    await panel(page).getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("slider", { name: /^Softbox \d$/ })).toHaveCount(2);
  });

  test("turns with the mouse, comes closer with the wheel and stops spinning where it is", async ({ page }) => {
    await enter(page);
    await tab(page, "Camera");
    const view = page.locator(".viewfinder");
    const box = await view.boundingBox();
    if (!box) throw new Error("no viewfinder");
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 100, y + 40, { steps: 6 });
    await page.mouse.up();
    await expect(number(page, "Orbit")).toHaveValue("45");
    await expect(number(page, "Elevation")).toHaveValue("23");
    await page.mouse.wheel(0, -300);
    await expect.poll(async () => Number(await number(page, "Zoom").inputValue())).toBeGreaterThan(130);
    await page.getByRole("button", { name: "Fit" }).first().click();
    await expect(number(page, "Zoom")).toHaveValue("100");
    await view.focus();
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    await page.waitForTimeout(700);
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Spin" })).toBeVisible();
    await expect(number(page, "Orbit")).not.toHaveValue("45");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(number(page, "Orbit")).toHaveValue("45");
    await panel(page).getByRole("button", { name: "Back" }).click();
    await expect(number(page, "Orbit")).toHaveValue("180");
  });

  test("keeps the sets of two tabs apart and offers the other one", async ({ page, context }) => {
    const second = await context.newPage();
    await withoutGraphics(second);
    await enter(page);
    await enter(second);
    // What happens in the first second after opening does not count as work.
    await page.waitForTimeout(1200);
    for (const [one, name] of [[page, "Alpha"], [second, "Beta"]] as const) {
      await one.bringToFront();
      await field(one, "Name").fill(name);
      await expect(one.getByText("Kept in this browser")).toBeVisible();
    }
    await second.reload();
    await expect(field(second, "Name")).toHaveValue("Beta");
    await second.getByRole("button", { name: "Show the other one" }).click();
    await expect(field(second, "Name")).toHaveValue("Alpha");
    await second.getByRole("button", { name: "Switch back" }).click();
    await expect(field(second, "Name")).toHaveValue("Beta");
  });

  test("a dialog stays when text is selected beyond its edge, and goes with a click beside it", async ({ page }) => {
    await enter(page);
    await page.getByRole("button", { name: "360° page" }).first().click();
    const dialog = page.getByRole("dialog", { name: "360° page" });
    const box = await dialog.getByRole("textbox", { name: "Title" }).boundingBox();
    if (!box) throw new Error("the title is not there");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(8, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(dialog).toBeVisible();
    await page.mouse.click(8, box.y);
    await expect(dialog).toBeHidden();
  });

  const label = (name: string) => png(60, 40, () => [194, 24, 91, 255], name);
  const cube = (name: string) => ({ ...glb(), name });
  const leftOut = (page: Page) => page.locator(".k-toast").filter({ hasText: "There was no place for every file." });

  test("gives several pictures a label each, and names the one that is left", async ({ page }) => {
    await enter(page);
    // Four pictures for three labels.
    await page.locator('input[type="file"]').first().setInputFiles([label("one.png"), label("two.png"), label("three.png"), label("four.png")]);
    await expect(leftOut(page)).toContainText("Left out: four.png");
    await shoot(page, "studio-several");
    for (const product of ["Box", "Bottle", "Can"]) {
      await page.getByRole("button", { name: product, exact: true }).first().click();
      await expect(panel(page).getByRole("radio", { name: "Picture" })).toBeChecked();
    }
    // All of it was one step.
    await page.keyboard.press("ControlOrMeta+z");
    await expect(panel(page).getByRole("radio", { name: "Words" })).toBeChecked();
  });

  test("puts every model that comes in on the table, also when two drops follow each other", async ({ page }) => {
    await enter(page);
    const tiles = panel(page).locator(".tiles .tile:not(.tile-add)");
    // Two models, a background, and one that was cut off on its way. The sample gives way to them.
    const whole = glb().buffer;
    await page.locator('input[type="file"]').first().setInputFiles([cube("left.glb"), label("beach.png"), { ...cube("torn.glb"), buffer: whole.subarray(0, whole.length - 20) }, cube("right.glb")]);
    await expect(tiles).toHaveText(["left", "right"]);
    await expect(page.locator(".k-toast[data-tone=bad]")).toContainText("torn.glb could not be opened.");
    await expect(page.locator(".k-toast[data-tone=bad]")).toContainText("This GLB file is not complete.");
    await tab(page, "Paper");
    await expect(panel(page).getByRole("group", { name: "What is behind the products" }).getByRole("radio", { name: "Picture" })).toBeChecked();

    // The second drop comes before the first has been worked off.
    await tab(page, "Products");
    await page.evaluate(
      (all) => {
        for (const files of all) {
          const data = new DataTransfer();
          for (const { name, content } of files) data.items.add(new File([Uint8Array.from(atob(content), (letter) => letter.charCodeAt(0))], name));
          document.body.dispatchEvent(new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true }));
        }
      },
      [["a.glb", "b.glb"], ["c.glb", "d.glb", "e.glb"]].map((names) => names.map((name) => ({ name, content: glb().buffer.toString("base64") }))),
    );
    await expect(tiles).toHaveText(["left", "right", "a", "b", "c", "d"]);
    await expect(leftOut(page)).toContainText("Left out: e.glb");
  });

  test("puts several pictures onto the shapes of the home page, and takes several models to the studio", async ({ page }) => {
    await page.goto("/");
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Put your picture on all six" }).click()]);
    expect(chooser.isMultiple()).toBe(true);
    await chooser.setFiles([png(60, 40, () => [194, 24, 91, 255], "one.png"), png(60, 40, () => [20, 90, 160, 255], "two.png")]);
    await expect(page.getByRole("button", { name: "Remove the picture" })).toBeVisible();
    const [other] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Open GLB" }).click()]);
    await other.setFiles([{ ...glb(), name: "left.glb" }, { ...glb(), name: "right.glb" }]);
    await expect(page.locator(".studio")).toHaveAttribute("data-open", "true");
    await expect(panel(page).locator(".tiles .tile:not(.tile-add)")).toHaveText(["left", "right"]);
  });

  test("opens every tab at its top", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 620 });
    await enter(page);
    for (const [from, to] of [["Products", "Light"], ["Light", "Paper"], ["Paper", "Products"]] as const) {
      await tab(page, from);
      await panel(page).evaluate((element) => element.scrollTo(0, 9999));
      expect(await panel(page).evaluate((element) => element.scrollTop), from).toBeGreaterThan(20);
      await tab(page, to);
      expect(await panel(page).evaluate((element) => element.scrollTop), to).toBe(0);
    }
  });

  test("has the gels in sight when the Light tab opens on a phone", async ({ page }) => {
    // With the address bar of the browser a phone of 844 px has about 750 left.
    for (const size of [{ width: 390, height: 750 }, { width: 360, height: 640 }, { width: 768, height: 1024 }]) {
      await page.setViewportSize(size);
      await enter(page);
      await tab(page, "Light");
      await settle(page);
      await shoot(page, `studio-gels-${size.width}`);
      // A finger reaches every gel from its top to its bottom, without scrolling first.
      const covered = await panel(page).locator(".gel").evaluateAll((gels) =>
        gels.flatMap((gel) => {
          const { left, width, top, bottom } = gel.getBoundingClientRect();
          return [top + 3, bottom - 3].every((y) => gel.contains(document.elementFromPoint(left + width / 2, y))) ? [] : [gel.textContent];
        }),
      );
      expect(covered, `${size.width} px`).toEqual([]);
    }
  });

  test("keeps an angle once, and orders every picture once", async ({ page }) => {
    await enter(page);
    const keep = page.getByRole("button", { name: "Keep this angle" });
    await keep.dblclick();
    await expect(page.locator(".angles li")).toHaveCount(1);
    await keep.click();
    await expect(page.getByText("This angle is kept already: Angle 1")).toBeVisible();
    await expect(page.locator(".angles li")).toHaveCount(1);
    await page.getByRole("button", { name: "Shot list" }).click();
    const dialog = page.getByRole("dialog", { name: "Shot list" });
    await expect(dialog.getByRole("checkbox", { name: "Angle 1" })).toBeChecked();
    await expect(dialog.getByRole("checkbox", { name: "As it is now" })).not.toBeChecked();
    await expect(dialog).toContainText("3 pictures in one ZIP file");
    // Only what somebody changes is stored. The names of the sizes follow the language.
    await dialog.getByRole("checkbox", { name: "Banner" }).uncheck();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("scenestage-orders") ?? "null"));
    expect(stored.map(({ id, name, on }: { id: string; name?: string; on: boolean }) => [id, name, on])).toEqual([["shop", undefined, true], ["story", undefined, true], ["banner", undefined, false], ["cutout", undefined, false]]);
  });

  test("says what is wrong with a file", async ({ page }) => {
    await enter(page);
    const input = page.locator('input[type="file"]').first();
    await input.setInputFiles({ name: "broken.glb", mimeType: "model/gltf-binary", buffer: Buffer.from("this is not a model") });
    const trouble = page.locator(".k-toast[data-tone=bad]");
    await expect(trouble).toContainText("This model could not be opened.");
    await expect(trouble).toHaveCSS("opacity", "1");
    await shoot(page, "studio-error");
    await input.setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: Buffer.from("this is not a picture") });
    await expect(trouble.filter({ hasText: "This picture could not be opened." })).toBeVisible();
    await input.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("notes") });
    await expect(trouble.filter({ hasText: "notes.txt" })).toBeVisible();
  });

  test("forgets everything on the privacy page, but asks first", async ({ page }) => {
    await enter(page);
    await field(page, "Name").fill("Gone");
    await page.waitForTimeout(1200);
    await page.goto("/privacy/");
    const clear = page.getByRole("button", { name: "Clear saved work" });
    // A double click asks as well, and does not answer the question at once.
    await clear.dblclick();
    await expect(page.getByText("It cannot be undone.")).toBeVisible();
    await shoot(page, "privacy-asks");
    await page.getByRole("button", { name: "Keep them" }).click();
    // The safe answer has the keyboard, and leads back to where it came from.
    await expect(clear).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Keep them" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(clear).toBeFocused();
    await page.goto("/editor/");
    await expect(field(page, "Name")).toHaveValue("Gone");
    await page.goto("/privacy/");
    await clear.click();
    await page.getByRole("button", { name: "Delete them" }).click();
    await expect(page.getByText(/are gone from this browser/)).toBeVisible();
    await page.goto("/editor/");
    await expect(page.locator(".studio")).toHaveAttribute("data-open", "true");
    await expect(field(page, "Name")).not.toHaveValue("Gone");
  });
});

// Pressed by the program and not by a hand, so the stage sleeps and shows its finished picture.
const press = (button: Locator) => button.dispatchEvent("click");

test("panels and dialogs are accessible", async ({ page }) => {
  await page.setViewportSize(sizes.desktop);
  const found: string[] = [];
  const inspect = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    for (const one of violations) if (one.impact === "serious" || one.impact === "critical") found.push(`${where}: ${one.id} ${one.nodes.slice(0, 3).map((node) => `${node.target.join(" ")} ${node.any[0]?.message ?? ""}`).join(" | ")}`);
    for (const wide of await overflow(page)) found.push(`${where}: ${wide}`);
    await shoot(page, `panel-${where}`);
  };
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await enter(page);
    for (const name of ["Products", "Light", "Paper", "Camera"]) {
      await press(page.getByRole("tab", { name, exact: true }));
      await inspect(`${name.toLowerCase()}-${theme}`);
    }
    await press(page.getByRole("button", { name: "Shot list" }));
    await inspect(`list-${theme}`);
  }
  expect(found).toEqual([]);
});

test("pages keep their shape on every screen and in every direction", async ({ page }) => {
  const found: string[] = [];
  const views = [["/", "de", 1440, 900], ["/", "ar", 1440, 900], ["/", "en", 1920, 1080], ["/", "en", 1024, 768], ["/", "de", 360, 740], ["/", "ar", 390, 844], ["/guide/", "ar", 1440, 900], ["/nowhere/", "en", 1440, 900], ["/editor/", "en", 1920, 1080], ["/editor/", "en", 1366, 768]] as const;
  for (const [address, lang, width, height] of views) {
    const name = `${{ "/": "home", "/guide/": "guide", "/nowhere/": "missing", "/editor/": "studio" }[address]}-${lang}-${width}`;
    await page.setViewportSize({ width, height });
    await page.goto(`${address}?lang=${lang}`);
    await page.waitForFunction((wanted) => document.documentElement.lang === wanted, lang);
    await settle(page, 700);
    for (const wide of await overflow(page)) found.push(`${name}: ${wide}`);
    await shoot(page, name);
  }
  expect(found).toEqual([]);
});

test("a low window keeps the words, the set and the shutter on one screen", async ({ page }) => {
  const found: string[] = [];
  const open = async (address: "/" | "/editor/", lang: string, width: number, height: number) => {
    await page.setViewportSize({ width, height });
    await (address === "/" ? page.goto(`/?lang=${lang}`) : enter(page, `/editor/?lang=${lang}`));
    await page.waitForFunction((wanted) => document.documentElement.lang === wanted, lang);
    await settle(page, 700);
  };
  for (const [address, lang, width, height] of [["/", "en", 844, 390], ["/", "ar", 932, 430], ["/", "de", 667, 375], ["/", "en", 1280, 600], ["/editor/", "en", 1280, 600], ["/editor/", "de", 667, 375], ["/editor/", "ar", 932, 430], ["/editor/", "en", 844, 390]] as const) {
    await open(address, lang, width, height);
    const name = `${address === "/" ? "home" : "studio"}-${lang}-${width}`;
    for (const wide of await overflow(page)) found.push(`${name}: ${wide}`);
    // On the home page other languages may take more room, and the page grows with them.
    if (address === "/editor/" || lang === "en") await expect(page.locator(".shutter")).toBeInViewport({ ratio: 0.98 });
    if (address === "/" && lang === "en") await expect(page.getByRole("link", { name: "Open this set in the studio" })).toBeInViewport({ ratio: 0.98 });
    await shoot(page, name);
  }
  await press(page.locator("#tab-light"));
  await shoot(page, "studio-low-light");
  await press(page.locator("#tab-products"));
  await press(page.getByRole("button", { name: "Add", exact: true }));
  await expect(page.getByRole("button", { name: "Open GLB" })).toBeInViewport({ ratio: 0.98 });
  await shoot(page, "studio-low-add");
  await page.keyboard.press("Escape");
  await press(page.locator(".desk-open"));
  await expect(page.getByRole("button", { name: "Shot list" })).toBeInViewport({ ratio: 0.98 });
  await shoot(page, "studio-low-output");
  await press(page.getByRole("button", { name: "Film" }));
  await expect(page.getByRole("dialog", { name: "Film" })).toBeVisible();
  await shoot(page, "studio-low-film");
  expect(found).toEqual([]);
});

test("the studio holds long words and turns around for Arabic", async ({ page }) => {
  const found: string[] = [];
  for (const [lang, width] of [["de", 1440], ["ar", 1440], ["de", 1024], ["en", 1024], ["en", 768], ["ar", 390], ["en", 390], ["de", 360]] as const) {
    await page.setViewportSize({ width, height: width < 700 ? 844 : 900 });
    await enter(page, `/editor/?lang=${lang}`);
    await page.waitForFunction((wanted) => document.documentElement.lang === wanted, lang);
    await settle(page, 700);
    for (const name of width < 700 ? ["products", "light", "camera"] : width < 900 ? ["products", "light", "paper", "camera"] : width < 1200 ? ["products", "paper"] : ["products"]) {
      await press(page.locator(`#tab-${name}`));
      for (const wide of await overflow(page)) found.push(`${lang} ${width} ${name}: ${wide}`);
      await shoot(page, `studio-${lang}-${width}-${name}`);
    }
  }
  expect(found).toEqual([]);
});
