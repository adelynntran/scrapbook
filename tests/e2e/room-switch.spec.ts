import { expect, test } from "@playwright/test";
import { open as openSite, openOld as open, PAGES } from "./helpers";

const button = { name: "the room", exact: true };
const FAILED = "the room didn't load, but the journal is all here";

test("if the room does not load, the switch says so and the site stays", async ({ page }) => {
  await page.route(/\/Room-[^/]*\.js/, (route) => route.abort());
  await open(page);
  await expect(page.getByText("prototype", { exact: true })).toBeVisible();
  await page.getByRole("button", button).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(FAILED)).toBeVisible();
  await expect(page.locator('[data-spread="cover"]')).toBeVisible();
});

test("the switch never touches the pages, the ribbon or the tabs", async ({ page }) => {
  // The longest note that can stand beside it.
  await page.route(/\/Room-[^/]*\.js/, (route) => route.abort());
  await open(page);
  await page.getByRole("button", button).click();
  await expect(page.getByText(FAILED)).toBeVisible();
  for (const [width, height] of [[1100, 600], [1280, 720], [1440, 860], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    for (const spread of PAGES) {
      await page.evaluate((hash) => (location.hash = hash), spread);
      await expect(page.locator(`[data-spread="${spread}"]`)).toBeVisible();
      const touching = await page.evaluate(() => {
        const a = document.querySelector(".room-switch")!.getBoundingClientRect();
        return ["[data-spread]", ".ribbon", ".tabs"].filter((other) => {
          const b = document.querySelector(other)!.getBoundingClientRect();
          return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        });
      });
      expect(touching, `${spread} at ${width}x${height}`).toEqual([]);
    }
  }
});

test("the room is one click away", async ({ page }) => {
  await openSite(page);
  await page.getByRole("link", button).click();
  await expect(page).toHaveURL(/\/demo\/$/);
  await expect(page.getByRole("heading", { name: "Adelynn Tran" })).toBeVisible();
});

test("a narrow window has no switch", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await openSite(page);
  await expect(page.getByRole("link", button)).toHaveCount(0);
  await open(page);
  await expect(page.getByRole("button", button)).toHaveCount(0);
});

test("a large touch screen has no switch", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium can pretend to have no mouse");
  const context = await browser.newContext({ viewport: { width: 1366, height: 1024 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await openSite(page);
  await expect(page.getByRole("link", button)).toHaveCount(0);
  await open(page);
  await expect(page.getByRole("button", button)).toHaveCount(0);
  await context.close();
});
