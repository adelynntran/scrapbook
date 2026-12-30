import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { enterRoom, openOld as open, PAGES, theRoom } from "./helpers";

const mug = (page: Page) => page.getByRole("button", { name: "Move the mug" });
const journal = (page: Page) => page.getByRole("button", { name: "Open the journal" });
const lamp = (page: Page) => page.getByRole("button", { name: "Lamp" });
const FAR_CORNER = { x: 60, y: 700 };

/** The buttons lie over the things on the desk, so this is where the mug is drawn. */
async function centre(thing: ReturnType<typeof mug>) {
  const box = (await thing.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** Enters the room and stops the clock. From then on time only passes in `run`. */
async function enterStopped(page: Page) {
  await page.clock.install();
  await open(page);
  await enterRoom(page);
  await page.clock.pauseAt(new Date(Date.now() + 5000));
  await page.clock.runFor(50);
}
const run = (page: Page, seconds: number) => page.clock.runFor(seconds * 1000);

/** Lets time pass until Percy does this. Returns everything it did on the way. */
async function until(page: Page, doing: string, seconds: number) {
  const did: string[] = [];
  for (let t = 0; t < seconds; t += 0.1) {
    const now = (await theRoom(page).getAttribute("data-doing"))!;
    if (did.at(-1) !== now) did.push(now);
    if (now === doing) return did;
    await run(page, 0.1);
  }
  throw new Error(`never saw "${doing}", only ${did.join(", ")}`);
}

async function dragMug(page: Page, to: { x: number; y: number }) {
  const from = await centre(mug(page));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await run(page, 0.6);
  await page.mouse.up();
  await run(page, 0.3);
}

test("the normal site downloads no 3D code, and the room does", async ({ page }) => {
  const scripts: Promise<{ url: string; text: string }>[] = [];
  page.on("response", (r) => {
    if (r.request().resourceType() === "script") scripts.push(r.text().then((text) => ({ url: r.url(), text })));
  });
  const with3D = async () => (await Promise.all(scripts)).filter((s) => /WebGLRenderer|WebGLShadowMap/.test(s.text));

  for (const spread of PAGES) await open(page, spread);
  await page.getByRole("button", { name: "Contact" }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "the room", exact: true }).hover();
  await page.waitForLoadState("networkidle");
  expect(scripts.length).toBeGreaterThan(0);
  expect(await with3D()).toEqual([]);
  // small pieces shared with demo/ may be fetched early, 3D may not
  for (const link of await page.locator('link[rel="modulepreload"], link[rel="prefetch"]').all()) {
    const file = await page.request.get((await link.getAttribute("href"))!);
    expect(await file.text()).not.toMatch(/WebGLRenderer|WebGLShadowMap/);
  }

  await enterRoom(page);
  expect((await with3D()).length).toBeGreaterThan(0);
});

test("the switch opens the room, and there is a way out", async ({ page }) => {
  await open(page);
  await enterRoom(page);
  await page.getByRole("button", { name: "leave the room" }).click();
  await expect(theRoom(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "the room", exact: true })).toBeFocused();
  // The 3D library lets go of the graphics card half a second later. That is not a failure.
  await page.waitForTimeout(900);
  await expect(page.getByText("prototype", { exact: true })).toBeVisible();
  await enterRoom(page);
});

test("resume, projects and contact stay one click away", async ({ page }) => {
  await open(page);
  await enterRoom(page);
  const asked = page.context().waitForEvent("request", (r) => r.url().endsWith("/resume.pdf"));
  await page.locator(".ribbon").getByRole("link", { name: "Resume" }).click();
  await asked;
  await page.locator(".ribbon").getByText("Contact").click();
  await expect(page.getByRole("dialog", { name: "Contact" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await page.locator(".ribbon").getByText("Projects").click();
  await expect(page.locator(".room[data-away]")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
  await page.getByRole("button", { name: "back to the desk" }).click();
  await expect(page.locator(".room:not([data-away])")).toBeVisible();
});

test("clicking the journal opens it, and the desk is one click back", async ({ page }) => {
  await open(page);
  await enterRoom(page);
  await expect(page.locator(".sheet")).toHaveCount(1);
  expect(await page.locator(".sheet").evaluate((el) => Boolean(el.closest("[inert]")))).toBe(true);
  const at = await centre(journal(page));
  await page.mouse.click(at.x, at.y);
  await expect(page.locator(".room[data-away]")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  expect(await page.locator(".sheet").evaluate((el) => Boolean(el.closest("[inert]")))).toBe(false);
  await page.getByRole("navigation", { name: "Pages" }).getByText("About me").click();
  await expect(page.locator('[data-spread="about"]')).toBeVisible();

  await page.getByRole("button", { name: "back to the desk" }).click();
  await expect(journal(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".room[data-away]")).toHaveCount(1);
  await page.locator(".room-leave").click(); // the one above the notebook
  await expect(theRoom(page)).toHaveCount(0);
});

test("the lamp turns the light off and on, by mouse and by keyboard", async ({ page }) => {
  await open(page);
  await enterRoom(page);
  const box = (await lamp(page).boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.62, box.y + box.height * 0.2); // the shade
  await expect(page.locator(".room[data-dark]")).toHaveCount(1);
  await expect(lamp(page)).toHaveAttribute("aria-pressed", "false");
  await lamp(page).press("Enter");
  await expect(page.locator(".room[data-dark]")).toHaveCount(0);
});

test("Percy notices the mug, puts it back, corrects it once and then leaves it alone", async ({ page }) => {
  await enterStopped(page);
  const home = await centre(mug(page));
  await dragMug(page, { x: 330, y: 640 });
  expect(apart(await centre(mug(page)), home)).toBeGreaterThan(400);

  const did = [...(await until(page, "going home", 25)), ...(await until(page, "idle", 6))];
  expect(did.filter((d, i) => d !== did[i - 1])).toEqual([
    "idle", "looking", "reaching", "gripping", "lifting", "carrying", "placing", "letting go",
    "judging", "adjusting", "letting go", "going home", "idle",
  ]);
  expect(apart(await centre(mug(page)), home)).toBeLessThan(2);
  await run(page, 5);
  await expect(theRoom(page)).toHaveAttribute("data-doing", "idle");
});

test("the visitor can take the mug back out of Percy's hand", async ({ page }) => {
  await enterStopped(page);
  await dragMug(page, { x: 330, y: 640 });
  await until(page, "carrying", 15);
  await run(page, 0.4);

  const held = await centre(mug(page));
  await page.mouse.move(held.x, held.y);
  await page.mouse.down();
  await page.mouse.move(300, 660, { steps: 5 });
  await run(page, 0.3);
  await expect(theRoom(page)).toHaveAttribute("data-doing", "resisting");
  await run(page, 0.4);
  await expect(theRoom(page)).toHaveAttribute("data-doing", "letting go");
  await run(page, 0.8);
  expect(apart(await centre(mug(page)), { x: 300, y: 660 })).toBeLessThan(60);

  // While it is held Percy waits, however long that takes. Afterwards it starts again.
  await run(page, 6);
  await expect(theRoom(page)).toHaveAttribute("data-doing", "idle");
  await page.mouse.up();
  await until(page, "carrying", 15);
});

test("letting go of the mug on the journal does not open the journal", async ({ page }) => {
  await enterStopped(page);
  const on = await centre(journal(page));
  await dragMug(page, on);
  const from = await centre(mug(page));
  await dragMug(page, { x: from.x + 30, y: from.y + 20 });
  await page.mouse.click(from.x + 30, from.y + 20);
  await run(page, 2);
  await expect(page.locator(".room:not([data-away])")).toBeVisible();
});

test("the keyboard moves the mug, and Escape puts it back", async ({ page }) => {
  await enterStopped(page);
  const home = await centre(mug(page));
  await mug(page).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Shift+ArrowLeft");
  await run(page, 0.6);
  expect(home.x - (await centre(mug(page))).x).toBeGreaterThan(200);
  await page.keyboard.press("Escape");
  await run(page, 0.5);
  expect(apart(await centre(mug(page)), home)).toBeLessThan(2);

  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Enter");
  await run(page, 0.5);
  await until(page, "going home", 25);
  expect(apart(await centre(mug(page)), home)).toBeLessThan(2);
});

test("in the dark Percy keeps still in the flashlight and works outside it", async ({ page }) => {
  await enterStopped(page);
  const home = await centre(mug(page));
  await dragMug(page, { x: 900, y: 730 });
  const left = await centre(mug(page));
  expect(apart(left, home)).toBeGreaterThan(100);
  await lamp(page).press("Enter");
  await page.mouse.move(775, 480); // Percy's foot, which never leaves this spot
  await run(page, 12);
  await expect(theRoom(page)).toHaveAttribute("data-doing", "idle");
  expect(apart(await centre(mug(page)), left)).toBeLessThan(2);

  await page.mouse.move(FAR_CORNER.x, FAR_CORNER.y);
  await until(page, "carrying", 15);
  await page.mouse.move(775, 480);
  await run(page, 0.1);
  const caught = await centre(mug(page));
  await run(page, 5);
  await expect(theRoom(page)).toHaveAttribute("data-doing", "carrying");
  expect(apart(await centre(mug(page)), caught)).toBeLessThan(1);

  await page.mouse.move(FAR_CORNER.x, FAR_CORNER.y);
  await until(page, "going home", 20);
  expect(apart(await centre(mug(page)), home)).toBeLessThan(2);
});

/** Small but different numbers, so the first wave comes after about 25 seconds. */
const EARLY = () => {
  let n = 0;
  Math.random = () => (n = (n + 1) % 1e6) / 1e9;
};

test("Percy waves, but only once in a while", async ({ page }) => {
  await page.addInitScript(EARLY);
  await enterStopped(page);
  await run(page, 15);
  await expect(theRoom(page)).toHaveAttribute("data-doing", "idle");
  await until(page, "waving", 12);
  await until(page, "idle", 8);
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("no waving, and the journal opens without the camera moving", async ({ page }) => {
    await page.addInitScript(EARLY);
    await enterStopped(page);
    for (let i = 0; i < 16; i++) {
      await run(page, 2);
      await expect(theRoom(page)).toHaveAttribute("data-doing", "idle");
    }
    // No time passes at all between the desk and the open journal, or on the way back.
    const seen = await centre(mug(page));
    await journal(page).click({ force: true });
    await expect(page.locator(".room[data-away]")).toHaveCount(1);
    await page.getByRole("button", { name: "back to the desk" }).click();
    await run(page, 0.05);
    expect(apart(await centre(mug(page)), seen)).toBeLessThan(1);
  });
});

test("nothing is drawn while the tab is hidden or the journal is open", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { frames: number };
    w.frames = 0;
    const real = WebGL2RenderingContext.prototype.clear;
    WebGL2RenderingContext.prototype.clear = function (mask) {
      w.frames++;
      real.call(this, mask);
    };
  });
  const drawn = async () => {
    const count = () => page.evaluate(() => (window as unknown as { frames: number }).frames);
    await page.waitForTimeout(150);
    const before = await count();
    await page.waitForTimeout(600);
    return (await count()) - before;
  };
  const hide = (hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, "hidden", { value: h, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);

  await open(page);
  await enterRoom(page);
  expect(await drawn()).toBeGreaterThan(5);
  await hide(true);
  expect(await drawn()).toBe(0);
  await hide(false);
  expect(await drawn()).toBeGreaterThan(5);
  await journal(page).press("Enter");
  await expect(page.locator(".room[data-away]")).toHaveCount(1);
  expect(await drawn()).toBe(0);
});

test("without WebGL the normal site stays, with a note", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  const asked: string[] = [];
  page.on("request", (r) => asked.push(r.url()));
  await open(page);
  await page.getByRole("button", { name: "the room", exact: true }).click();
  await expect(page.getByText("no 3D here, your browser can't draw it")).toBeVisible();
  await expect(theRoom(page)).toHaveCount(0);
  expect(asked.filter((url) => /Room/.test(url))).toEqual([]);
  await page.locator(".ribbon").getByText("Projects").click();
  await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
});

test("losing the graphics card goes back to the normal site", async ({ page }) => {
  await open(page);
  await enterRoom(page);
  await page.locator(".room canvas").evaluate((c) => c.dispatchEvent(new Event("webglcontextlost")));
  await expect(theRoom(page)).toHaveCount(0);
  await expect(page.getByText("the room didn't load, but the journal is all here")).toBeVisible();
});

test("a window that gets too small goes back to the normal site", async ({ page }) => {
  await open(page);
  await enterRoom(page);
  await page.setViewportSize({ width: 900, height: 700 });
  await expect(theRoom(page)).toHaveCount(0);
  await expect(page.locator('[data-spread="cover"]')).toBeVisible();
});

test("no accessibility violations in the room, light or dark", async ({ page }) => {
  await open(page);
  await enterRoom(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await lamp(page).press("Enter");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
