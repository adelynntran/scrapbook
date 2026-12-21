import { expect, test } from "@playwright/test";
import { middle, open, position } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { turns: number };
    w.turns = 0;
    const real = document.startViewTransition?.bind(document);
    if (real) document.startViewTransition = ((f: () => void) => ((w.turns += 1), real(f))) as typeof document.startViewTransition;
  });
});

const turns = (page: import("@playwright/test").Page) => page.evaluate(() => (window as unknown as { turns: number }).turns);

test("no page slide and no animation, while everything still works", async ({ page }) => {
  await open(page);
  await page.waitForTimeout(1300); // the note would be wiggling now
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);

  await page.getByRole("navigation", { name: "Pages" }).getByText("Projects").click();
  await expect(page.locator('[data-spread="projects"]')).toBeVisible();
  expect(await turns(page)).toBe(0);

  const before = await position(page, "projects-star");
  const from = await middle(page, '[data-scrap="projects-star"]');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 50, from.y + 30, { steps: 4 });
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.mouse.up();
  expect((await position(page, "projects-star")).x).toBeLessThan(before.x);
});

test("without the setting, pages do slide", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page);
  await page.getByRole("navigation", { name: "Pages" }).getByText("Projects").click();
  await expect(page.locator('[data-spread="projects"]')).toBeVisible();
  expect(await turns(page)).toBe(1);
});
