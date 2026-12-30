import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// With ?test=still nothing moves until the test asks for it. Twenty steps a second are enough to see every blink.
const enter = async (page: Page, query = "?test=still") => {
  await page.goto(`/demo/${query}`);
  await expect(page.locator("html")).toHaveAttribute("data-room", "ready", { timeout: 20_000 });
};
const run = (page: Page, seconds: number) =>
  page.evaluate((s) => { for (let i = 0; i < s * 20; i++) (window as any).room.frame(1 / 20); }, seconds);
const get = (page: Page, what: string) => page.evaluate((w) => w.split(".").reduce((o: any, k) => o[k], (window as any).room), what);

test("the words and links are there before the room is", async ({ page }) => {
  await page.route(/live-|three\.module/, () => {}); // never arrives
  await page.goto("/demo/", { waitUntil: "commit" });
  await expect(page.getByRole("heading", { name: "Adelynn Tran" })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("computer science student in Toronto");
  await page.getByRole("button", { name: "projects" }).click();
  await expect(page.getByRole("heading", { name: "Percy" })).toBeVisible();
});

test("draws without errors", async ({ page }) => {
  const wrong: string[] = [];
  page.on("pageerror", (e) => wrong.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/favicon|404/.test(m.text()) && wrong.push(m.text()));
  await enter(page);
  await run(page, 12);
  expect(wrong).toEqual([]);
});

test("each thing on the desk opens its place with one click", async ({ page }) => {
  for (const [x, y, check] of [
    [707, 670, async () => expect(page.getByRole("heading", { name: "SmartCane" })).toBeVisible()],
    [1395, 440, async () => expect(page.locator("#card h2").first()).toHaveText("SmartCane")],
    [1200, 725, async () => expect(page.getByRole("link", { name: "adelynn.tr@gmail.com" })).toBeVisible()],
    [980, 690, async () => expect(page).toHaveURL(/\/#about$/)],
    [250, 720, async () => expect(page).toHaveURL(/resume\.pdf$/)],
  ] as const) {
    await page.setViewportSize({ width: 1440, height: 860 });
    if (x === 250) {
      // browsers without a PDF viewer download the file, so only look at the request
      await enter(page);
      const asked = page.waitForRequest(/resume\.pdf$/);
      await page.mouse.click(x, y);
      await asked;
      continue;
    }
    await enter(page);
    await page.mouse.click(x, y);
    await check();
  }
});

test("the lamp can be clicked off and on, and says what it does", async ({ page }) => {
  await enter(page);
  await page.mouse.click(840, 180);
  await run(page, 1);
  expect(await get(page, "state.level")).toBe(0);
  await expect(page.getByRole("button", { name: "Turn the lamp on" })).toBeVisible();
  await page.waitForTimeout(650);
  await page.mouse.click(840, 180);
  await run(page, 1);
  expect(await get(page, "state.level")).toBe(1);
});

test("the lamp blinks until you ask it not to, and the choice is kept", async ({ page }) => {
  const lowest = () => page.evaluate(() => { let low = 1; for (let i = 0; i < 500; i++) { (window as any).room.frame(1 / 20); low = Math.min(low, (window as any).room.state.level); } return low; });
  await enter(page);
  expect(await lowest()).toBeLessThan(0.05);
  await page.getByRole("button", { name: "Keep the lamp steady" }).click();
  await run(page, 1);
  expect(await lowest()).toBe(1);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-room", "ready");
  await expect(page.getByRole("button", { name: "Keep the lamp steady" })).toHaveAttribute("aria-pressed", "true");
  expect(await lowest()).toBe(1);
});

test("Percy picks up the cube with the projects and puts it back", async ({ page }) => {
  await enter(page);
  expect(await get(page, "touch.off")).toBeLessThan(0.002);
  const before = await get(page, "cube.position.y");
  await page.getByRole("button", { name: "projects" }).click();
  await run(page, 5);
  expect(await get(page, "cube.position.y")).toBeGreaterThan(before + 0.2);
  await page.keyboard.press("Escape");
  // the focus is back on the link, which lifts the cube a little
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await run(page, 6);
  expect(await get(page, "cube.position.y")).toBeCloseTo(before, 4);
});

test("works by keyboard and gives the focus back", async ({ page, browserName }) => {
  await enter(page);
  const projects = page.getByRole("button", { name: "projects" });
  await projects.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(projects).toBeFocused();
  if (browserName === "chromium") {
    await page.keyboard.press("Tab");
    await run(page, 0.2);
    await expect(page.locator("#hint")).toHaveText("About Adelynn");
  }
});

test("the view turns with the mouse and never past the photographs", async ({ page }) => {
  for (const size of [{ width: 1000, height: 700 }, { width: 1440, height: 860 }, { width: 2560, height: 1080 }]) {
    await page.setViewportSize(size);
    await enter(page);
    const edges: number[] = [];
    for (const x of [2, size.width - 2]) {
      await page.mouse.move(x, 4);
      await run(page, 5);
      const half = await page.evaluate(() => { const { cam } = (window as any).room; return (Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) * 180) / Math.PI; });
      const yaw = await get(page, "yaw");
      edges.push(x < 10 ? yaw - half : yaw + half);
    }
    expect(edges[0]).toBeGreaterThan(-62);
    expect(edges[1]).toBeLessThan(82);
    expect(edges[1]).toBeGreaterThan(half(size));
  }
  function half({ width, height }: { width: number; height: number }) { return Math.min(46, (Math.atan(Math.tan((25 * Math.PI) / 180) * (width / height)) * 180) / Math.PI); }
});

test("nothing moves by itself with reduced motion", async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1440, height: 860 } });
  await enter(page);
  const picture = () => page.evaluate(() => { const c = document.querySelector("canvas")!; (window as any).room.frame(1 / 60); const x = Object.assign(document.createElement("canvas"), { width: 360, height: 215 }).getContext("2d")!; x.drawImage(c, 0, 0, 360, 215); return [...x.getImageData(0, 0, 360, 215).data]; });
  await page.mouse.move(20, 60);
  await run(page, 1);
  const a = await picture();
  await page.mouse.move(900, 520);
  await run(page, 20);
  const b = await picture();
  expect(a.reduce((most, v, i) => Math.max(most, Math.abs(v - b[i])), 0)).toBeLessThan(8);
  await page.close();
});

test("without 3D the words and links still work", async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = (() => null) as never; });
  await page.goto("/demo/");
  await expect(page.locator("#hint")).toContainText("can't draw the room");
  await page.getByRole("button", { name: "contact her" }).click();
  await expect(page.getByRole("link", { name: "adelynn.tr@gmail.com" })).toBeVisible();
});

test("a phone gets the scrapbook", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium");
  const page = await browser.newPage({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true });
  await page.goto("/demo/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("#room")).toHaveCount(0);
  await page.close();
});

test("has no accessibility problems, with and without a card", async ({ page }) => {
  await enter(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "projects" }).click();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
