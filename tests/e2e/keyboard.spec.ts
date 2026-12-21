import { expect, test } from "@playwright/test";
import { open, position, scrap } from "./helpers";

test("everything important is reachable with Tab, in a sensible order", async ({ page, browserName }) => {
  await open(page);
  // Safari only tabs to links with Option held down, unless the visitor changes a setting.
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  const names: string[] = [];
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press(tab);
    names.push(await page.evaluate(() => document.activeElement!.textContent || document.activeElement!.getAttribute("aria-label")!));
  }
  expect(names).toEqual(["Resume", "Projects", "Contact", "Cover", "About me", "Projects", "the room", "Resume", "Projects"]);
});

test("focus is easy to see", async ({ page, browserName }) => {
  await open(page);
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  const ring = await page.evaluate(() => {
    const s = getComputedStyle(document.activeElement!);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
  });
  expect(ring).toEqual({ style: "solid", width: 3 });
});

test("the ribbon works with Enter, and closing a letter returns focus", async ({ page }) => {
  await open(page);
  const contact = page.getByRole("button", { name: "Contact" });
  await contact.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Contact" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(contact).toBeFocused();

  await page.getByRole("navigation", { name: "Quick links" }).getByText("Projects").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeFocused();
});

test("a link on a card opens with Enter", async ({ page }) => {
  await open(page, "projects");
  await page.getByRole("link", { name: "Understudy on GitHub" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("https://github.com/adelynntran/understudy");
});

test("arrow keys turn pages and stop at both ends", async ({ page }) => {
  await open(page);
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator('[data-spread="cover"]')).toBeVisible();
  for (const spread of ["about", "projects", "projects"]) {
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(`[data-spread="${spread}"]`)).toBeVisible();
  }
});

test("a piece can be picked up, moved, put down and put back", async ({ page }) => {
  await open(page);
  const start = await position(page, "moth");
  const handle = page.getByRole("button", { name: "Move moth" });
  const status = page.getByRole("main").getByRole("status");

  await handle.focus();
  await page.keyboard.press("Enter");
  await expect(scrap(page, "moth")).toHaveAttribute("data-held", "");
  await expect(status).toContainText("Picked up moth");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("Enter");
  await expect(status).toContainText("Put down moth");
  const moved = await position(page, "moth");
  expect(moved.x).toBeLessThan(start.x);
  expect(moved.y).toBeLessThan(start.y - 30);
  await expect(page.locator('[data-spread="cover"]')).toBeVisible();

  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(status).toContainText("Put moth back");
  expect(await position(page, "moth")).toEqual(moved);
});

test("turning the page while holding a piece does not jam the next one", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Move moth" }).focus();
  await page.keyboard.press("Enter");
  await page.evaluate(() => (location.hash = "about"));
  await expect(page.locator('[data-spread="about"]')).toBeVisible();
  const before = await position(page, "about-star");
  await page.getByRole("button", { name: "Move gold star" }).focus();
  await page.keyboard.press("ArrowDown");
  expect((await position(page, "about-star")).y).toBeGreaterThan(before.y);
});
