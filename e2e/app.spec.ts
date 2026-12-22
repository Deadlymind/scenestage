// The main journeys through the studio.
import { expect, test } from "@playwright/test";
import { report, settle, shoot, sizes, watch } from "./site";

test("the home page develops its own picture", async ({ page }) => {
  test.setTimeout(150_000);
  const problems = watch(page);
  await page.setViewportSize(sizes.desktop);
  await page.goto("/");
  await settle(page);
  const started = Date.now();
  const times: Record<string, number> = {};
  const picture = page.locator(".hero-picture");
  await expect(picture).toHaveAttribute("data-state", /quick|fine/, { timeout: 90_000 });
  times.quick = Date.now() - started;
  await expect(picture).toHaveAttribute("data-state", "fine", { timeout: 90_000 });
  times.fine = Date.now() - started;
  await shoot(page, "home-live");
  report("engine", times);
  expect(problems).toEqual([]);
});
