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

/** Where something is in the window. */
const find = (page: Page, name: string, up = 0) =>
  page.evaluate(([name, up]) => {
    const { cam, toys, head, boxes } = (window as any).room, v = cam.position.clone();
    const p = name === "head" ? head : toys.toys.find((t: any) => t.name === name)?.body.position;
    if (p) v.set(p.x * 0.085, 0.73 + (p.y + (up as number)) * 0.085, p.z * 0.085);
    else boxes[name].getCenter(v);
    v.project(cam);
    return { x: ((v.x + 1) * innerWidth) / 2, y: ((1 - v.y) * innerHeight) / 2 };
  }, [name, up] as const);
const point = async (page: Page, name: string, up = 0) => {
  // pointing turns the view a little, so look twice
  for (let n = 0; n < 2; n++) { const { x, y } = await find(page, name, up); await page.mouse.move(x, y); await run(page, 0.4); }
  const at = await find(page, name, up);
  await page.mouse.move(at.x, at.y);
  return at;
};
const click = async (page: Page, name: string) => { const { x, y } = await point(page, name); await page.mouse.click(x, y); };
const calm = (page: Page) => page.evaluate(() => (window as any).room.life.setSteady(true));
const where = (page: Page, name: string) => page.evaluate((n) => (window as any).room.toys.toys.find((t: any) => t.name === n).body.position.toArray() as number[], name);
/** Takes something to Percy's head and lets go. */
const putOnHead = async (page: Page, name: string) => {
  const from = await point(page, name);
  await page.mouse.down();
  await page.mouse.move(from.x - 10, from.y - 40);
  for (let n = 0; n < 8; n++) { const { x, y } = await find(page, "head", 1.4); await page.mouse.move(x, y); await run(page, 0.2); }
  await page.mouse.up();
  await run(page, 0.5);
};

test("each thing in the room opens its place with one click", async ({ page }) => {
  for (const [name, check] of [
    ["projects", () => expect(page.locator("#card h2").first()).toHaveText("Percy")],
    ["cube", () => expect(page.locator("#card h2").first()).toHaveText("Percy")],
    ["smartcane", () => expect(page.locator("#card h2").first()).toHaveText("SmartCane")],
    ["contact", () => expect(page.getByRole("link", { name: "adelynn.tr@gmail.com" })).toBeVisible()],
    ["about", () => expect(page).toHaveURL(/\/#about$/)],
  ] as const) {
    await enter(page);
    await click(page, name);
    await check();
  }
  // browsers without a PDF viewer download the file, so only look at the request
  await enter(page);
  const asked = page.waitForRequest(/resume\.pdf$/);
  await click(page, "resume");
  await asked;
});

test("dragging the cube picks it up and opens nothing", async ({ page }) => {
  await enter(page);
  await calm(page);
  const before = await where(page, "cube"), { x, y } = await point(page, "cube");
  await page.mouse.down();
  await page.mouse.move(x - 60, y - 90, { steps: 4 });
  await run(page, 0.6);
  expect((await where(page, "cube"))[1]).toBeGreaterThan(before[1] + 0.8);
  await page.mouse.up();
  await run(page, 3);
  expect((await where(page, "cube"))[1]).toBeLessThan(before[1] + 1.2); // it fell again
  await expect(page.locator("#card")).toBeHidden();
});

test("what falls on the floor is back after the dark", async ({ page }) => {
  await enter(page);
  await calm(page);
  const home = await where(page, "mug");
  await page.evaluate(() => { const { toys } = (window as any).room, mug = toys.toys.find((t: any) => t.name === "mug"); toys.grab(mug); toys.drop(); mug.body.velocity.set(30, 8, 0); });
  await run(page, 3);
  expect((await where(page, "mug"))[1]).toBeLessThan(-6);
  await page.getByRole("button", { name: "turn the lamp off" }).click();
  await run(page, 1);
  (await where(page, "mug")).forEach((v, i) => expect(v).toBeCloseTo(home[i], 1));
});

test("Percy sleeps in the light, wears what you put on its head, and shakes it off in the dark", async ({ page }) => {
  await enter(page);
  await calm(page);
  await run(page, 1);
  expect(await get(page, "state.open")).toBe(0);
  await putOnHead(page, "cone");
  expect(await get(page, "toys.hat.name")).toBe("cone");
  await page.getByRole("button", { name: "turn the lamp off" }).click();
  await run(page, 4);
  expect(await get(page, "toys.hat")).toBeNull();
  expect(await get(page, "state.wake")).toBeGreaterThan(0.95);
  await page.waitForTimeout(650);
  await page.getByRole("button", { name: "turn the lamp on" }).click();
  await run(page, 3);
  expect(await get(page, "state.asleep")).toBe(true);
});

test("the third poke puts the lamp out", async ({ page }) => {
  await enter(page);
  for (let n = 0; n < 3; n++) { await click(page, "head"); await run(page, 0.2); }
  await run(page, 1);
  expect(await get(page, "state.level")).toBe(0);
  await expect(page.getByRole("button", { name: "turn the lamp on" })).toBeVisible();
});

test("the lamp can be clicked off and on, and says what it does", async ({ page }) => {
  await enter(page);
  await calm(page);
  await click(page, "lamp");
  await run(page, 1);
  expect(await get(page, "state.level")).toBe(0);
  await expect(page.getByRole("button", { name: "turn the lamp on" })).toBeVisible();
  await page.waitForTimeout(650);
  await click(page, "lamp");
  await run(page, 1);
  expect(await get(page, "state.level")).toBe(1);
});

test("the lamp blinks until you ask it not to, and the choice is kept", async ({ page }) => {
  const lowest = () => page.evaluate(() => { let low = 1; for (let i = 0; i < 500; i++) { (window as any).room.frame(1 / 20); low = Math.min(low, (window as any).room.state.level); } return low; });
  await enter(page);
  expect(await lowest()).toBeLessThan(0.05);
  await page.getByRole("button", { name: "keep the lamp steady" }).click();
  await run(page, 1);
  expect(await lowest()).toBe(1);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-room", "ready");
  await expect(page.getByRole("button", { name: "keep the lamp steady" })).toHaveAttribute("aria-pressed", "true");
  expect(await lowest()).toBe(1);
});

test("works by keyboard and gives the focus back", async ({ page, browserName }) => {
  await enter(page);
  const projects = page.getByRole("button", { name: "projects" });
  await projects.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "close" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(projects).toBeFocused();
  if (browserName === "chromium") {
    await page.keyboard.press("Tab");
    await run(page, 0.2);
    expect(await get(page, "hot")).toBe("about");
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
  await page.getByRole("button", { name: "contact" }).click();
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
