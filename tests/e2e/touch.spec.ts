import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { middle, open, position, scrap } from "./helpers";

// Real touch input through Chrome's own protocol, so the browser decides what scrolls.
type Point = { x: number; y: number };
const touch = (cdp: CDPSession, type: "touchStart" | "touchMove" | "touchEnd", at?: Point) =>
  cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });

async function swipe(page: Page, cdp: CDPSession, from: Point, by: Point, holdMs: number) {
  await touch(cdp, "touchStart", from);
  await page.waitForTimeout(holdMs);
  for (let i = 1; i <= 10; i++) {
    await touch(cdp, "touchMove", { x: from.x + (by.x * i) / 10, y: from.y + (by.y * i) / 10 });
    await page.waitForTimeout(16);
  }
  await touch(cdp, "touchEnd");
}

test("a normal swipe that starts on a piece scrolls and moves nothing", async ({ page }) => {
  await open(page, "projects");
  const cdp = await page.context().newCDPSession(page);
  const before = await position(page, "curi-photo");
  await swipe(page, cdp, await middle(page, '[data-scrap="curi-photo"]'), { x: 0, y: -180 }, 0);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
  expect(await position(page, "curi-photo")).toEqual(before);
});

test("holding a piece lifts it, and the page does not scroll while it moves", async ({ page }) => {
  await open(page, "projects");
  const cdp = await page.context().newCDPSession(page);
  const before = await position(page, "curi-photo");
  await swipe(page, cdp, await middle(page, '[data-scrap="curi-photo"]'), { x: 40, y: 150 }, 400);
  const after = await position(page, "curi-photo");
  expect(after.x - before.x).toBeCloseTo(40, 0);
  expect(after.y - before.y).toBeCloseTo(150, 0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(scrap(page, "curi-photo")).not.toHaveAttribute("data-held");
});

test("holding a link and dragging, or just letting go, does not open it", async ({ page }) => {
  await open(page, "projects");
  await page.getByRole("link", { name: "Understudy on GitHub" }).scrollIntoViewIfNeeded();
  const cdp = await page.context().newCDPSession(page);
  const before = await position(page, "understudy");
  const link = '[data-scrap="understudy"] a';
  await swipe(page, cdp, await middle(page, link), { x: 10, y: -90 }, 400);
  expect((await position(page, "understudy")).y - before.y).toBeCloseTo(-90, 0);
  await swipe(page, cdp, await middle(page, link), { x: 0, y: 0 }, 400);
  await page.waitForTimeout(400);
  await expect(page).toHaveURL(/#projects$/);

  await page.getByRole("link", { name: "Understudy on GitHub" }).tap();
  await expect(page).toHaveURL("https://github.com/adelynntran/understudy");
});
