import { expect, test } from "@playwright/test";
import { open, PAGES, position, scrap } from "./helpers";

test("the first screen has the name, the introduction and all the links, without scrolling", async ({ page }) => {
  await open(page);
  for (const id of ["name", "intro", "resume-tag", "projects-tag"]) {
    await expect(scrap(page, id)).toBeInViewport({ ratio: 0.97 });
  }
});

test("one page shows at a time and the ribbon stays while scrolling", async ({ page }) => {
  await open(page, "projects");
  await expect(page.locator("[data-spread]")).toHaveCount(1);
  await page.evaluate(() => scrollTo(0, 900));
  await expect(page.getByRole("button", { name: "Contact" })).toBeInViewport({ ratio: 1 });
});

test("a tap opens a link on a card and turns pages", async ({ page }) => {
  await open(page);
  await page.getByRole("link", { name: /Next page/ }).tap();
  await expect(page.locator('[data-spread="about"]')).toBeVisible();
  await page.getByRole("navigation", { name: "Quick links" }).getByText("Projects").tap();
  await page.getByRole("link", { name: "Planfinity on GitHub" }).tap();
  await expect(page).toHaveURL("https://github.com/adelynntran/Planfinity");
});

test("a quick tap does not move a piece", async ({ page }) => {
  await open(page);
  const before = await position(page, "moth");
  await scrap(page, "moth").tap({ force: true });
  expect(await position(page, "moth")).toEqual(before);
});

test("links and buttons are big enough for a thumb", async ({ page }) => {
  await open(page);
  for (const el of await page.locator(".ribbon > *, .tabs a, .tag > *, .turn a").all()) {
    expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
  }
});

test("narrow and wide phones fit", async ({ page }) => {
  for (const width of [320, 360, 430, 768]) {
    await page.setViewportSize({ width, height: 740 });
    for (const spread of PAGES) {
      await open(page, spread);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${spread} at ${width}`).toBeLessThanOrEqual(width);
    }
  }
});
