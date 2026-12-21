import { expect, test, type Page } from "@playwright/test";
import { middle, open, position, scrap } from "./helpers";

async function drag(page: Page, from: { x: number; y: number }, by: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + by.x / 2, from.y + by.y / 2, { steps: 4 });
  await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 4 });
  await page.mouse.up();
}

test("a sticker follows the mouse, stays where it is dropped and is lifted meanwhile", async ({ page }) => {
  await open(page);
  const before = await position(page, "moth");
  const from = await middle(page, '[data-scrap="moth"]');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 80, from.y - 90, { steps: 5 });
  await expect(scrap(page, "moth")).toHaveAttribute("data-held", "");
  await page.mouse.up();
  await expect(scrap(page, "moth")).not.toHaveAttribute("data-held");
  await page.mouse.move(from.x + 200, from.y - 200);
  const after = await position(page, "moth");
  expect(after.x - before.x).toBeCloseTo(80, 0);
  expect(after.y - before.y).toBeCloseTo(-90, 0);
});

test("dragging a card by its link moves the card and does not open the link", async ({ page }) => {
  await open(page, "projects");
  const link = page.getByRole("link", { name: "Understudy on GitHub" });
  const before = await position(page, "understudy");
  await drag(page, await middle(page, '[data-scrap="understudy"] a'), { x: 60, y: -70 });
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/#projects$/);
  expect((await position(page, "understudy")).x - before.x).toBeCloseTo(60, 0);

  // Dropped back on the very same spot, it still must not open.
  const at = await middle(page, '[data-scrap="understudy"] a');
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 40, at.y, { steps: 3 });
  await page.mouse.move(at.x, at.y, { steps: 3 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/#projects$/);

  await link.click();
  await expect(page).toHaveURL("https://github.com/adelynntran/understudy");
});

test("a click that shakes by a few pixels still opens the link", async ({ page }) => {
  await open(page, "projects");
  const at = await middle(page, '[data-scrap="planfinity"] a');
  await drag(page, at, { x: 3, y: 1 });
  await expect(page).toHaveURL("https://github.com/adelynntran/Planfinity");
});

test("the name, the introduction and the links cannot be moved", async ({ page }) => {
  await open(page);
  for (const id of ["name", "intro", "resume-tag", "projects-tag"]) {
    const before = await position(page, id);
    await drag(page, await middle(page, `[data-scrap="${id}"]`), { x: 90, y: 60 });
    expect(await position(page, id)).toEqual(before);
    await page.keyboard.press("Escape");
  }
});

test("a sticker dropped on a link does not cover it", async ({ page }) => {
  await open(page);
  const from = await middle(page, '[data-scrap="moth"]');
  const tag = await middle(page, '[data-scrap="projects-tag"] a');
  await drag(page, from, { x: tag.x - from.x, y: tag.y - from.y });
  await page.mouse.click(tag.x, tag.y);
  await expect(page).toHaveURL(/#projects$/);
});

test("a piece cannot be thrown off the page", async ({ page }) => {
  await open(page);
  await drag(page, await middle(page, '[data-scrap="cover-star-1"]'), { x: 900, y: 900 });
  const star = await middle(page, '[data-scrap="cover-star-1"]');
  const sheet = (await page.locator("[data-spread]").boundingBox())!;
  expect(star.x).toBeLessThanOrEqual(sheet.x + sheet.width + 1);
  expect(star.y).toBeLessThanOrEqual(sheet.y + sheet.height + 1);
});

test("text on a card can be selected without moving the card", async ({ page }) => {
  await open(page, "projects");
  const before = await position(page, "planfinity");
  const line = (await page.getByText("A degree planner for York University").boundingBox())!;
  await drag(page, { x: line.x + 4, y: line.y + 14 }, { x: 150, y: 0 });
  expect(await page.evaluate(() => getSelection()!.toString().length)).toBeGreaterThan(5);
  expect(await position(page, "planfinity")).toEqual(before);
});

test("moved pieces stay put when the page is turned and turned back", async ({ page }) => {
  await open(page);
  await drag(page, await middle(page, '[data-scrap="film"]'), { x: 120, y: -60 });
  const moved = await position(page, "film");
  const tabs = page.getByRole("navigation", { name: "Pages" });
  await tabs.getByText("Projects").click();
  await expect(page.locator('[data-spread="projects"]')).toBeVisible();
  await tabs.getByText("Cover").click();
  await expect(page.locator('[data-spread="cover"]')).toBeVisible();
  expect(await position(page, "film")).toEqual(moved);
});

test("the ribbon stays in reach when a small laptop window scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 620 });
  await open(page, "projects");
  await page.mouse.move(600, 300);
  await page.mouse.wheel(0, 2000);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: "Contact" })).toBeInViewport({ ratio: 1 });
});
