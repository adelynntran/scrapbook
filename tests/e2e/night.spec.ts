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
    const { cam, toys, head, boxes, journal } = (window as any).room, v = cam.position.clone();
    const p = name === "head" ? head : toys.toys.find((t: any) => t.name === name)?.body.position;
    if (p) v.set(p.x * 0.085, 0.74 + (p.y + (up as number)) * 0.085, p.z * 0.085);
    else if (name === "about") journal.group.localToWorld(v.set(1.3, 0.45, 0.4));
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
const mode = (page: Page, value: string) => page.evaluate((v) => { (window as any).room.mode = v; }, value);
const calm = (page: Page) => mode(page, "steady");
const dial = (page: Page, says: string) => page.getByRole("button", { name: `Lamp switch: ${says}` });
const reader = (page: Page) => page.getByRole("region", { name: "In your hands" });
/** Puts something elsewhere, as if a visitor had left it there. */
const leave = (page: Page, name: string, at: number[]) => page.evaluate(([name, at]) => { const { toys } = (window as any).room, t = toys.toys.find((t: any) => t.name === name); toys.grab(t); toys.drop(); t.body.position.set(...(at as [number, number, number])); t.body.velocity.setZero(); t.idle = 0; }, [name, at] as const);
const atHome = async (page: Page, name: string) => { const [now, home] = await page.evaluate((n) => { const t = (window as any).room.toys.toys.find((t: any) => t.name === n); return [t.body.position.toArray(), t.home.p.toArray()] as number[][]; }, name); now.forEach((v, i) => expect(Math.abs(v - home[i])).toBeLessThan(0.15)); };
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

for (const [name, id, link] of [
  ["projects", "projects", "Percy on GitHub"],
  ["cube", "projects", "Percy on GitHub"],
  ["smartcane", "projects", "SmartCane on GitHub"],
  ["contact", "letter", "adelynn.tr@gmail.com"],
  ["about", "about", null],
] as const) {
  test(`one click on "${name}" opens its place`, async ({ page }) => {
    await enter(page);
    await click(page, name);
    await run(page, 4);
    expect(await get(page, "reader.id")).toBe(id);
    if (link) await expect(reader(page).getByRole("link", { name: link })).toBeAttached();
    else await expect(reader(page).getByRole("heading", { name: "About me" })).toBeAttached();
  });
}

test("one click on the resume opens it", async ({ page }) => {
  // browsers without a PDF viewer download the file, so only look at the request
  await enter(page);
  const asked = page.waitForRequest(/resume\.pdf$/);
  await click(page, "resume");
  await asked;
});

test("the pages turn by button, key, click and drag, and Escape puts the journal back", async ({ page }) => {
  await enter(page);
  const about = page.getByRole("link", { name: "about me" }), id = () => get(page, "reader.id");
  await about.click();
  await run(page, 4);
  await page.getByRole("button", { name: "next page" }).click();
  await run(page, 3);
  expect(await id()).toBe("projects");
  await expect(page.getByRole("button", { name: "next page" })).toBeHidden();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await run(page, 3);
  expect(await id()).toBe("cover");
  const edge = await page.evaluate(() => { const { journal, cam } = (window as any).room, v = journal.group.localToWorld(cam.position.clone().set(2.45, 0.4, 0.5)).project(cam); return { x: ((v.x + 1) * innerWidth) / 2, y: ((1 - v.y) * innerHeight) / 2 }; });
  await page.mouse.click(edge.x, edge.y);
  await run(page, 3);
  expect(await id()).toBe("about");
  await page.mouse.move(edge.x, edge.y);
  await page.mouse.down();
  await page.mouse.move(edge.x - 500, edge.y, { steps: 4 });
  await run(page, 0.2);
  expect(await id()).toBe("about"); // still in your hand
  await page.mouse.up();
  await run(page, 3);
  expect(await id()).toBe("projects");
  await page.keyboard.press("Escape");
  await expect(about).toBeFocused();
  await run(page, 3);
  expect(await get(page, "reader.hold")).toBe(0);
});

test("nothing from the page below shows through a page", async ({ page }) => {
  await enter(page);
  await page.getByRole("button", { name: "projects" }).click();
  await run(page, 4);
  for (const [spread, by] of [["projects", -1], ["about", 1], ["about", -1], ["cover", 1]] as const) {
    await page.evaluate((s) => (window as any).room.reader.take(s), spread);
    await run(page, 4);
    const seen = await page.evaluate((by) => {
      const { room } = window as any, canvas = room.renderer.domElement, { reader } = room, small = Object.assign(document.createElement("canvas"), { width: 480, height: 286 }), c = small.getContext("2d", { willReadFrequently: true })!;
      const look = () => { reader.hover({ kind: "edge", by }); reader.step(1 / 60, { x: 0, y: 0 }, true, false); room.draw(0, false); c.drawImage(canvas, 0, 0, 480, 286); return c.getImageData(0, 0, 480, 286).data; };
      for (let i = 0; i < 60; i++) look();
      const others = reader.pieces.filter((p: any) => p.n !== reader.spread), a = look();
      others.forEach((p: any) => { p.mesh.material.opacity = 0; });
      const b = look();
      others.forEach((p: any) => { p.mesh.material.opacity = 1; });
      let changed = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) changed++;
      return changed / (480 * 286);
    }, by);
    expect(seen, `${spread}, edge ${by}`).toBeLessThan(0.02); // only what the lifted corner uncovers
  }
});

test("a loose piece can be moved, and dragging it never follows its link", async ({ page }) => {
  await page.route(/github\.com/, (route) => route.fulfill({ contentType: "text/html", body: "GitHub stand-in" }));
  await enter(page);
  await page.getByRole("button", { name: "projects" }).click();
  await run(page, 4);
  const link = reader(page).getByRole("link", { name: "Percy on GitHub" });
  const middle = async () => { const b = (await link.boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const before = await middle();
  await page.mouse.move(before.x, before.y);
  await page.mouse.down();
  await page.mouse.move(before.x + 40, before.y - 80, { steps: 4 });
  await run(page, 0.3);
  await page.mouse.up();
  await run(page, 1);
  const after = await middle();
  expect(before.y - after.y).toBeGreaterThan(40);
  await expect(page).toHaveURL(/\/demo\//);
  await page.mouse.click(after.x, after.y);
  await expect(page).toHaveURL(/github\.com\/adelynntran/);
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
  expect(await get(page, "reader.what")).toBeNull();
});

for (const [how, name, at] of [["off", "cube", [3, 0.5, 3]], ["steady", "mug", [0.4, 0.6, -1]], ["off", "marble", [1, -5, 6]], ["off", "letter d", [-3.6, 1.2, 3]]] as const) {
  test(`Percy puts back the ${name} with the lamp ${how}`, async ({ page }) => {
    await enter(page);
    await mode(page, how);
    await run(page, 3);
    await leave(page, name, [...at]);
    let carried = false;
    for (let n = 0; n < 40; n++) { await run(page, 0.5); carried ||= Boolean((await get(page, "tidy.job"))?.has); }
    expect(carried, name).toBe(true);
    await atHome(page, name);
    expect(await get(page, "state.asleep")).toBe(how === "steady");
  });
}

test("you can take a thing out of Percy's hand", async ({ page }) => {
  await enter(page);
  await mode(page, "off");
  await run(page, 3);
  await leave(page, "cube", [3, 0.5, 3]);
  for (let n = 0; n < 200 && (await get(page, "tidy.job"))?.step !== "carry"; n++) await run(page, 0.05);
  expect((await get(page, "tidy.job"))?.step).toBe("carry");
  const { x, y } = await find(page, "cube");
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 40, y - 40, { steps: 3 });
  await run(page, 0.1);
  expect(await get(page, "toys.held.name")).toBe("cube");
  expect(await get(page, "tidy.job")).toBeNull();
  await page.mouse.up();
});

test("Percy sleeps in the light, wears what you put on its head, and shakes it off in the dark", async ({ page }) => {
  await enter(page);
  await calm(page);
  await run(page, 1);
  expect(await get(page, "state.open")).toBe(0);
  await putOnHead(page, "cone");
  expect(await get(page, "toys.hat.name")).toBe("cone");
  await mode(page, "off");
  await run(page, 4);
  expect(await get(page, "toys.hat")).toBeNull();
  expect(await get(page, "state.wake")).toBeGreaterThan(0.95);
  await mode(page, "steady");
  await run(page, 20);
  expect(await get(page, "state.asleep")).toBe(true);
});

test("the third poke puts the lamp out", async ({ page }) => {
  await enter(page);
  for (let n = 0; n < 3; n++) { await click(page, "head"); await run(page, 0.2); }
  await run(page, 1);
  expect(await get(page, "state.level")).toBe(0);
  await expect(dial(page, "off")).toBeVisible();
});

test("the lamp can be clicked off and on, and says what it does", async ({ page }) => {
  await enter(page);
  await calm(page);
  await click(page, "lamp");
  await run(page, 1);
  expect(await get(page, "state.level")).toBe(0);
  await expect(dial(page, "off")).toBeVisible();
  await click(page, "lamp");
  await run(page, 1);
  expect(await get(page, "state.level")).toBe(1);
});

test("the switch flickers, steadies and puts out the lamp, and the choice is kept", async ({ page }) => {
  const lowest = () => page.evaluate(() => { let low = 1; for (let i = 0; i < 500; i++) { (window as any).room.frame(1 / 20); low = Math.min(low, (window as any).room.state.level); } return low; });
  await enter(page);
  await expect(dial(page, "flicker")).toBeVisible();
  expect(await lowest()).toBeLessThan(0.05);
  await click(page, "dial"); // one click, one position on
  await expect(dial(page, "steady")).toBeVisible();
  await run(page, 1);
  expect(await lowest()).toBe(1);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-room", "ready");
  await expect(dial(page, "steady")).toBeVisible();
  expect(await lowest()).toBe(1);
  await dial(page, "steady").focus(); // and by keyboard
  await page.keyboard.press("Enter");
  await run(page, 1);
  await expect(dial(page, "off")).toBeFocused();
  expect(await get(page, "state.level")).toBe(0);
  // turned by hand
  const c = await point(page, "dial");
  await page.mouse.move(c.x - 40, c.y - 8);
  await page.mouse.down();
  await page.mouse.move(c.x - 20, c.y - 40, { steps: 3 });
  await page.mouse.move(c.x + 30, c.y - 30, { steps: 3 });
  await run(page, 0.5);
  await page.mouse.up();
  await expect(dial(page, "off")).toHaveCount(0);
  await run(page, 1);
  expect(await get(page, "life.on")).toBe(true);
});

test("however fast you turn the switch, the light never becomes a strobe", async ({ page }) => {
  await enter(page);
  const most = await page.evaluate(() => {
    const { room } = window as any, changes: number[] = [];
    let was = true, worst = 0;
    for (let i = 0; i < 600; i++) {
      room.mode = i % 4 < 2 ? "off" : "steady";
      room.frame(1 / 60);
      const lit = room.state.level > 0.5;
      if (lit !== was) { was = lit; changes.push(i / 60); worst = Math.max(worst, changes.filter((t) => t > i / 60 - 1).length); }
    }
    return worst;
  });
  expect(most).toBeLessThanOrEqual(3); // at most two times dark in any second
});

test("works by keyboard and gives the focus back", async ({ page, browserName }) => {
  await enter(page);
  const projects = page.getByRole("button", { name: "projects" });
  await projects.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "put it back" })).toBeFocused();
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

test("has no accessibility problems, with and without the journal", async ({ page }) => {
  await enter(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "projects" }).click();
  await run(page, 4);
  await page.waitForTimeout(900);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
