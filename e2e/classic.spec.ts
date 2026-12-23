// What people make in one design while the other one is there as well. Runs with both designs behind the real web server.
import { expect, type Page, test } from "@playwright/test";
import { button, listen, open, press, shows, stored } from "./both/steps";
import { glb, png } from "./samples";

/** Drafts and files of the new design. They stand in a database that all Loadout apps have in common, under the name of this one. */
const drafts = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(async () => {
    const found: Record<string, string> = {};
    if (!(await indexedDB.databases()).some(({ name }) => name === "loadout")) return found;
    const wait = <T>(request: IDBRequest<T>) =>
      new Promise<T>((done, failed) => {
        request.onsuccess = () => done(request.result);
        request.onerror = () => failed(request.error);
      });
    const db = await wait(indexedDB.open("loadout"));
    const shelf = db.transaction("drafts").objectStore("drafts");
    const [keys, values] = await Promise.all([wait(shelf.getAllKeys()), wait(shelf.getAll())]);
    db.close();
    keys.forEach((key, at) => {
      if (String(key).startsWith("scenestage")) found[String(key)] = JSON.stringify(values[at], (_, value) => (value instanceof Blob ? `${value.type} ${value.size}` : value));
    });
    return found;
  });
const shoot = (page: Page, name: string) => page.screenshot({ path: `../.shots/classic-${name}.jpg`, type: "jpeg", quality: 82 });

test.use({ viewport: { width: 1440, height: 900 } });
test.setTimeout(180_000);

test("the classic design keeps no work, so the new one opens beside it and nothing is lost", async ({ page, context }) => {
  const faults = listen(page);
  await open(page, "/editor/", "classic");
  const model = page.locator(".scenestage .file");
  const orbit = page.getByRole("slider", { name: "Orbit" });
  const choose = page.getByRole("button", { name: "Open GLB" });
  await expect(choose).toBeEnabled();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), choose.click()]);
  await chooser.setFiles(glb());
  await expect(model).toHaveText("cube.glb");
  await expect(page.getByText("12 triangles")).toBeVisible();
  await orbit.press("ArrowRight");
  await expect(orbit).toHaveValue("23");
  await page.getByRole("button", { name: "16:9", exact: true }).click();
  await page.waitForTimeout(1500);
  expect([await stored(page), await drafts(page)], "the classic design stores nothing of this").toEqual([{}, {}]);

  const opened = context.waitForEvent("page");
  await button(page, "classic").filter({ visible: true }).first().click();
  const beside = await opened;
  await shows(beside, "new");
  await expect(beside.locator(".studio")).toHaveAttribute("data-open", "true");
  await shoot(page, "1-stays");
  await shows(page, "classic");
  await expect(model).toHaveText("cube.glb");
  await expect(orbit).toHaveValue("23");
  await expect(page.getByRole("button", { name: "16:9", exact: true })).toHaveAttribute("aria-pressed", "true");

  // That is why the button must not leave the page: opened again, the classic design begins with its own sample.
  await open(page, "/editor/", "classic");
  await expect(model).toHaveText("Camera");
  await expect(orbit).toHaveValue("28");
  expect(faults).toEqual([]);
});

test("what is built in the new design stays as it is while somebody works in the classic one", async ({ page }) => {
  const faults = listen(page);
  const panel = page.getByRole("tabpanel");
  const name = panel.getByRole("textbox", { name: "Name", exact: true });
  const tile = (one: string) => panel.getByRole("button", { name: one, exact: true }).first();
  const list = page.getByRole("dialog", { name: "Shot list" });
  const studio = async () => {
    await open(page, "/editor/", "new");
    await expect(page.locator(".studio")).toHaveAttribute("data-open", "true");
  };

  // A label, a model, a picture, other light and another shot list.
  await studio();
  await name.fill("Rinse");
  await page.locator('input[type="file"]').first().setInputFiles([glb(), png(60, 40, () => [194, 24, 91, 255], "mark.png")]);
  await expect(tile("cube")).toBeVisible();
  await page.getByRole("radio", { name: "Mint" }).first().check({ force: true });
  await page.getByRole("button", { name: "Shot list" }).click();
  await list.getByRole("checkbox", { name: "Banner" }).uncheck();
  await list.getByRole("button", { name: "Close" }).click();
  await expect(page.getByText("Kept in this browser")).toBeVisible();
  const mine = [await stored(page), await drafts(page)];
  // The set, the list of the files, the model and the picture.
  expect(Object.keys(mine[1])).toHaveLength(4);

  // Nothing is open beside it now, so the button changes this tab.
  await press(page, "new");
  await page.getByRole("button", { name: "Headset" }).click();
  await expect(page.locator(".scenestage .file")).toHaveText("Headset");
  await page.getByRole("slider", { name: "Zoom" }).press("ArrowRight");
  await page.waitForTimeout(1500);
  expect([await stored(page), await drafts(page)], "the classic design leaves it alone").toEqual(mine);

  await studio();
  await expect(page.locator("html")).toHaveAttribute("data-look", "mint");
  await tile("cube").click();
  await expect(panel).toContainText("12 triangles");
  await tile("Bottle").click();
  await expect(panel.getByRole("radio", { name: "Picture" })).toBeChecked();
  await page.getByRole("button", { name: "Shot list" }).click();
  await expect(list.getByRole("checkbox", { name: "Banner" })).not.toBeChecked();
  await expect(list.getByRole("checkbox", { name: "Shop" })).toBeChecked();
  await list.getByRole("button", { name: "Close" }).click();
  await shoot(page, "2-still-there");

  // Pressed right after the last letter.
  await tile("Can").click();
  await name.fill("Foam");
  await press(page, "new");
  await studio();
  await tile("Can").click();
  await expect(name).toHaveValue("Foam");

  // The button that promises it leaves nothing behind.
  await open(page, "/privacy/", "new");
  await page.getByRole("button", { name: "Clear saved work" }).click();
  await page.getByRole("button", { name: "Delete them" }).click();
  await expect(page.getByText(/are gone from this browser/)).toBeVisible();
  expect([await stored(page), await drafts(page)]).toEqual([{}, {}]);
  expect(faults).toEqual([]);
});
