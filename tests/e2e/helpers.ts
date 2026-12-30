import { expect, type Page } from "@playwright/test";

export const PAGES = ["cover", "about", "projects"] as const;

export const scrap = (page: Page, id: string) => page.locator(`[data-scrap="${id}"]`);

export async function open(page: Page, spread: string = "cover", query = "") {
  // Nothing in the tests should reach the internet.
  await page.route(/github\.com/, (route) => route.fulfill({ contentType: "text/html", body: "<h1>GitHub stand-in</h1>" }));
  await page.goto(`/${query}#${spread}`);
  await expect(page.locator(`[data-spread="${spread}"]`)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

/** Where a piece is on its page, in pixels, without the effect of its rotation or of scrolling. */
export async function position(page: Page, id: string) {
  return scrap(page, id).evaluate((el) => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return { x: m.e, y: m.f };
  });
}

export async function middle(page: Page, selector: string) {
  const box = (await page.locator(selector).first().boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** The first room, made of paper. It is no longer linked, but still there. */
export const openOld = (page: Page, spread?: string) => open(page, spread, "?paper-room");

export const theRoom = (page: Page) => page.locator(".room");

/** Flips the switch and waits until the desk can be seen and used. */
export async function enterRoom(page: Page) {
  await page.getByRole("button", { name: "the room", exact: true }).click();
  await expect(page.locator(".room:not([data-away])")).toBeVisible();
  await expect(page.getByRole("button", { name: "Open the journal" })).toBeFocused();
}
