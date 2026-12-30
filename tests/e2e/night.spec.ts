import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// With ?test=still nothing moves until the test asks for it. Twenty steps a second are enough to see every blink.
const enter = async (page: Page, query = "?test=still", greeted = false) => {
  await page.goto(`/demo/${query}`);
  await expect(page.locator("html")).toHaveAttribute("data-room", "ready", { timeout: 20_000 });
  if (!greeted) await page.evaluate(() => (window as any).room.tidy.skip()); // most tests start when Percy has put its card down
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
  const asked = page.context().waitForEvent("request", (r) => r.url().endsWith("/resume.pdf"));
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

for (const [how, name, at] of [["off", "cube", [3, 0.5, 3]], ["steady", "mug", [0.4, 0.6, -1]], ["off", "screw 1", [1, -5, 6]], ["off", "tape", [1.4, 0.4, 3]], ["off", "letter d", [-3.6, 1.2, 3]], ["off", "screwdriver", [1.9, 0.5, 0.6]], ["steady", "hello", [-1.2, 1.2, 2.6]], ["off", "hello", [1, 1.5, 2.6]], ["steady", "screw 2", [0.2, 0.5, 1]], ["off", "Project Hail Mary", [2.2, 0.9, 2.2]]] as const) {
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
  test.slow(); // it draws some two thousand frames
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

// ---------- the drawings on the wall
/** Walks to a place: 1 is in front of the drawings, 2 round the corner. */
const walkTo = async (page: Page, place: number) => {
  await expect(page.locator("html")).toHaveAttribute("data-places", "ready", { timeout: 20_000 });
  if (place) await page.getByRole("button", { name: "drawings", exact: true }).click();
  await expect.poll(() => get(page, "walk.goal")).toBe(1);
  await run(page, 3);
  if (place === 2) { await page.getByRole("button", { name: "round the corner" }).click(); await expect.poll(() => get(page, "walk.goal")).toBe(2); await run(page, 2); }
};
const sheetAt = (page: Page, n: number) => page.evaluate((n) => { const { papers, cam } = (window as any).room, v = cam.position.clone().setFromMatrixPosition(papers[n].matrix).project(cam); return { x: ((v.x + 1) * innerWidth) / 2, y: ((1 - v.y) * innerHeight) / 2 }; }, n);
const taken = async (page: Page, n: number) => { await expect.poll(async () => { await run(page, 0.3); return (await get(page, "wall.settled")) && (await get(page, "wall.held")); }, { timeout: 10_000 }).toBe(n); };
const drawing = (page: Page) => page.evaluate(() => { const c = document.querySelector("canvas")!; (window as any).room.draw(0, false); const x = Object.assign(document.createElement("canvas"), { width: 360, height: 215 }).getContext("2d")!; x.drawImage(c, 0, 0, 360, 215); return [...x.getImageData(0, 0, 360, 215).data]; });

test("you can walk to the drawings, round the corner and back", async ({ page }) => {
  await enter(page);
  await calm(page);
  const start = page.getByRole("button", { name: "drawings", exact: true });
  await walkTo(page, 1);
  expect(await get(page, "walk.place")).toBe(1);
  expect(await get(page, "walk.light")).toBeGreaterThan(0.99);
  await expect(page.getByRole("main")).toBeHidden();
  await page.getByRole("button", { name: "round the corner" }).click();
  await run(page, 2);
  expect(await get(page, "walk.place")).toBe(2);
  await page.getByRole("button", { name: "step back" }).click();
  await run(page, 2);
  expect(await get(page, "walk.place")).toBe(1);
  await page.getByRole("button", { name: "back to the desk" }).click();
  await run(page, 4);
  expect(await get(page, "walk.place")).toBe(0);
  expect(await get(page, "walk.light")).toBeLessThan(0.01);
  await expect(start).toBeFocused();
  await expect(page.getByRole("button", { name: "projects" })).toBeVisible();
  await click(page, "contact"); // and everything on the desk still works
  await run(page, 3);
  expect(await get(page, "reader.id")).toBe("letter");
});

test("one turn of the wheel is one place, however long it spins", async ({ page }) => {
  await enter(page);
  await expect(page.locator("html")).toHaveAttribute("data-places", "ready", { timeout: 20_000 });
  await page.mouse.move(700, 300);
  for (let n = 0; n < 14; n++) { await page.mouse.wheel(0, 120); await run(page, 0.2); }
  await run(page, 3);
  expect(await get(page, "walk.place")).toBe(1);
  await page.waitForTimeout(450);
  await page.mouse.wheel(0, 120);
  await expect.poll(() => get(page, "walk.goal")).toBe(2);
  await run(page, 2);
  for (const place of [1, 0]) { await page.waitForTimeout(450); await page.mouse.wheel(0, -120); await expect.poll(() => get(page, "walk.goal")).toBe(place); await run(page, 3); }
  expect(await get(page, "walk.place")).toBe(0);
});

for (const place of [1, 2]) test(`every drawing ${place === 1 ? "beside the moon" : "round the corner"} comes off the wall and goes back`, async ({ page }) => {
  test.setTimeout(90_000);
  await enter(page);
  await calm(page);
  await walkTo(page, place);
  const all: { n: number; wall: number; name: string }[] = await page.evaluate(() => (window as any).room.papers.map(({ n, wall, name }: any) => ({ n, wall, name })));
  expect(all.length).toBe(25);
  const bare = place === 1 ? [720, 430] : [1040, 640]; // no drawing there: pointing at one holds the view still
  await page.mouse.move(bare[0], bare[1]);
  await run(page, 6);
  const before = await drawing(page);
  for (const { n, name } of all.filter((d) => d.wall === place)) {
    for (let k = 0; k < 3; k++) { const { x, y } = await sheetAt(page, n); await page.mouse.move(x, y); await run(page, 0.4); }
    const { x, y } = await sheetAt(page, n);
    expect(await get(page, "hot"), name).toBe(n);
    await page.mouse.click(x, y);
    await taken(page, n);
    await page.mouse.click(x, y); // a click tapes it back up
    await run(page, 1);
    expect(await get(page, "wall.busy"), name).toBe(false);
  }
  await page.mouse.move(bare[0], bare[1]);
  await run(page, 6);
  const after = await drawing(page);
  // Percy and the moth may have moved, the wall has not
  expect(before.filter((v, i) => Math.abs(v - after[i]) > 30).length / before.length).toBeLessThan(0.02);
});

test("the drawings work by keyboard and say what is on them", async ({ page, browserName }) => {
  await enter(page);
  await walkTo(page, 1);
  const first = page.getByRole("button", { name: /seen from behind/ });
  await first.focus();
  await page.keyboard.press("Enter");
  await taken(page, 0);
  await expect(page.getByRole("button", { name: "next one" })).toBeFocused();
  await expect(page.locator("#sheet-text")).toContainText("seen from behind");
  await page.keyboard.press("ArrowRight");
  await taken(page, 1);
  await page.keyboard.press("ArrowLeft");
  await taken(page, 0);
  await page.keyboard.press("ArrowLeft");
  await taken(page, 24);
  await page.keyboard.press("ArrowRight");
  await taken(page, 0);
  await page.keyboard.press("Escape");
  await expect(first).toBeFocused();
  await run(page, 2);
  if (browserName === "chromium") { await page.keyboard.press("Tab"); await run(page, 0.2); expect(await get(page, "hot")).toBe(1); }
  await page.keyboard.press("Escape");
  await run(page, 3);
  expect(await get(page, "walk.place")).toBe(0);
});

test("the second lamp stumbles once and never becomes a strobe", async ({ page }) => {
  await enter(page);
  await expect(page.locator("html")).toHaveAttribute("data-places", "ready", { timeout: 20_000 });
  const dips = await page.evaluate(() => {
    const { room } = window as any, down: number[] = [];
    let before = 0, falling = false, worst = 0;
    for (let i = 0; i < 1200; i++) { // back and forth as fast as it goes
      if (i % 20 === 0) room.walk.go((i / 20) % 2 ? 0 : 1);
      room.walk.step(1 / 60);
      const l = room.walk.light;
      if (l < before - 0.02 && !falling) { falling = true; down.push(i / 60); worst = Math.max(worst, down.filter((t) => t > i / 60 - 1).length); }
      if (l > before + 0.02) falling = false;
      before = l;
    }
    return worst;
  });
  expect(dips).toBeLessThanOrEqual(2);
});

test("at every place the view stays inside the photographs", async ({ page }) => {
  for (const size of [{ width: 1000, height: 700 }, { width: 2560, height: 1080 }]) {
    await page.setViewportSize(size);
    await enter(page);
    for (const [place, left, right, down, up] of [[1, -78, 88, -64, 38], [2, -2, 142, -40, 38]]) {
      await walkTo2(page, place);
      for (const [x, y] of [[2, 2], [size.width - 2, 2], [2, size.height - 2], [size.width - 2, size.height - 2]]) {
        await page.mouse.move(x, y);
        await run(page, 3);
        const seen = await page.evaluate(() => { const { cam } = (window as any).room; return [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]].map(([x, y]) => { const d = cam.position.clone().set(x, y, 0.5).unproject(cam).sub(cam.position).normalize(); return [(Math.atan2(d.x, -d.z) * 180) / Math.PI, (Math.asin(d.y) * 180) / Math.PI]; }); });
        for (const [turn, high] of seen) { expect(turn).toBeGreaterThan(left); expect(turn).toBeLessThan(right); expect(high).toBeGreaterThan(down); expect(high).toBeLessThan(up); }
      }
    }
  }
  async function walkTo2(page: Page, place: number) {
    await expect(page.locator("html")).toHaveAttribute("data-places", "ready", { timeout: 20_000 });
    await page.evaluate((n) => { const { walk } = (window as any).room; walk.go(n); }, place);
    await run(page, 5);
  }
});

test("with reduced motion you are there at once and the second lamp is simply on", async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1440, height: 860 } });
  await enter(page);
  await expect(page.locator("html")).toHaveAttribute("data-places", "ready", { timeout: 20_000 });
  await page.getByRole("button", { name: "drawings", exact: true }).click();
  await expect.poll(() => get(page, "walk.goal")).toBe(1);
  await run(page, 0.05);
  expect(await get(page, "walk.place")).toBe(1);
  expect(await get(page, "walk.light")).toBe(1);
  await page.close();
});

test("the wall has no accessibility problems", async ({ page }) => {
  await enter(page);
  await walkTo(page, 1);
  await page.waitForTimeout(900);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: /seen from behind/ }).focus();
  await page.keyboard.press("Enter");
  await taken(page, 0);
  await page.waitForTimeout(900);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

// ---------- the card that Percy hands you
const greeting = (page: Page) => enter(page, "?test=still", true);
const cardButton = (page: Page) => page.locator("#take-card");

test("Percy hands you a card, you take it, read it and put it down", async ({ page }) => {
  await greeting(page);
  await calm(page);
  await run(page, 3);
  expect(await get(page, "tidy.job.step")).toBe("wait");
  expect(await get(page, "state.asleep")).toBe(true); // in its sleep
  await expect(cardButton(page)).toHaveAccessibleName("Take the card from Percy");
  await expect(page.getByRole("heading", { name: "Hi, I'm Adelynn Tran." })).toBeAttached();
  const { x, y } = await point(page, "hello");
  await expect(page.locator("#hint")).toHaveText("for you");
  await page.mouse.click(x, y);
  await run(page, 3);
  expect(await get(page, "reader.id")).toBe("hello");
  await expect(reader(page).getByRole("heading", { name: "Hi, I'm Adelynn Tran." })).toBeAttached();
  await expect(page.getByRole("button", { name: "next page" })).toBeHidden();
  await page.keyboard.press("Escape");
  await run(page, 2);
  await atHome(page, "hello");
  await click(page, "hello"); // and again from the desk
  await run(page, 2);
  expect(await get(page, "reader.id")).toBe("hello");
});

test("a card that nobody takes ends up on the desk, and Percy says hello only once", async ({ page }) => {
  await greeting(page);
  await run(page, 10);
  expect(await get(page, "tidy.greeting")).toBe(true);
  await run(page, 16);
  expect(await get(page, "tidy.job")).toBeNull();
  await atHome(page, "hello");
  await expect(cardButton(page)).toHaveAccessibleName("Hello card");
  await greeting(page);
  await run(page, 1);
  expect(await get(page, "tidy.job")).toBeNull();
});

test("the card does not get in the way, and quick changes never leave two things in your hands", async ({ page }) => {
  await greeting(page);
  await run(page, 3);
  await page.getByRole("button", { name: "contact" }).click(); // something else first
  await run(page, 7);
  expect(await get(page, "reader.id")).toBe("letter");
  await atHome(page, "hello");
  await page.keyboard.press("Escape");
  await run(page, 0.2); // the letter is still on its way down
  await page.getByRole("link", { name: "about me" }).click();
  await run(page, 4);
  expect(await get(page, "reader.id")).toBe("about");
  // the journal itself is in front of you, not the letter
  expect(await page.evaluate(() => { const { journal, cam } = (window as any).room; return journal.group.getWorldPosition(cam.position.clone()).distanceTo(cam.position); })).toBeLessThan(0.7);
});

test("the card can be pulled out of Percy's hand and thrown, and comes back", async ({ page }) => {
  await greeting(page);
  await mode(page, "off");
  await run(page, 3);
  const { x, y } = await point(page, "hello");
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 60, { steps: 4 });
  await run(page, 0.5);
  expect(await get(page, "toys.held.name")).toBe("hello");
  await page.mouse.up();
  await run(page, 25);
  await atHome(page, "hello");
});

test("the card works by keyboard, and with reduced motion the words stay on the page", async ({ page, browser }) => {
  await greeting(page);
  await run(page, 2);
  await cardButton(page).focus();
  await page.keyboard.press("Enter");
  await run(page, 2);
  expect(await get(page, "reader.id")).toBe("hello");
  await page.waitForTimeout(900);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(cardButton(page)).toBeFocused();
  const calmPage = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1440, height: 860 } });
  await greeting(calmPage);
  await run(calmPage, 2);
  await expect(cardButton(calmPage)).toBeHidden();
  expect((await calmPage.locator(".note").boundingBox())!.width).toBeGreaterThan(300);
  await calmPage.close();
});

// ---------- the old computer
const computer = (page: Page) => page.getByRole("region", { name: "The old computer" });
const folder = (page: Page, name: string) => computer(page).getByRole("listitem").filter({ hasText: name }).locator("a, button");

test("you lean in to the old computer, and its folders open on the screen", async ({ page }) => {
  await enter(page);
  await calm(page);
  const at = await page.evaluate(() => { const { pc, cam } = (window as any).room, v = pc.box(); void cam; return { x: v.x + v.w / 2, y: v.y + v.h / 2 }; });
  await page.mouse.move(at.x, at.y);
  await run(page, 0.4);
  await expect(page.locator("#hint")).toHaveText("use my computer");
  await page.mouse.click(at.x, at.y);
  await run(page, 1.5);
  expect(await get(page, "pc.settled")).toBe(true);
  for (const name of ["about me", "projects", "resume", "drawings"]) {
    const box = (await folder(page, name).boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThan(44);
  }
  await folder(page, "about me").click();
  await expect(computer(page).getByRole("heading", { name: "about me" })).toBeVisible();
  await expect(computer(page)).toContainText("York University");
  await computer(page).getByRole("button", { name: "close this window" }).click();
  await expect(folder(page, "about me")).toBeFocused();
  await folder(page, "projects").click();
  await expect(computer(page).locator(".files button")).toHaveText(["Percy", "SmartCane", "Gastric Ultrasound Analysis", "Hack Canada"]);
  await computer(page).getByRole("button", { name: "Hack Canada" }).click();
  await expect(computer(page)).toContainText("judging 210 projects");
  await expect(computer(page).getByRole("img", { name: /Hack Canada/ })).toHaveCount(2);
  await computer(page).getByRole("button", { name: "back" , exact: true }).click();
  await expect(computer(page).getByRole("button", { name: "Hack Canada" })).toBeFocused();
  await computer(page).getByRole("button", { name: "SmartCane" }).click();
  await expect(computer(page).getByRole("link", { name: "SmartCane on GitHub" })).toHaveAttribute("href", /github\.com/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press("Escape"); // back to the folders
  await expect(computer(page).getByRole("button", { name: "SmartCane" })).toBeFocused();
  await page.keyboard.press("Escape"); // the window
  await expect(folder(page, "projects")).toBeFocused();
  await page.mouse.click(8, 400); // beside the computer
  await run(page, 1.5);
  expect(await get(page, "pc.near")).toBe(0);
  await expect(computer(page)).toBeHidden();
});

test("the old computer works by keyboard, and passes the axe checks", async ({ page }) => {
  await enter(page);
  await calm(page);
  const sit = page.getByRole("button", { name: "Use the old computer" });
  await sit.focus();
  await page.keyboard.press("Enter");
  await run(page, 1.5);
  await expect(folder(page, "about me")).toBeFocused();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(100);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press("ArrowUp"); // reads on, does not walk away
  expect(await get(page, "walk.goal")).toBe(0);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(sit).toBeFocused();
  await run(page, 1.5);
  await sit.press("Enter");
  await run(page, 0.3); // you change your mind on the way
  await page.keyboard.press("Escape");
  await run(page, 1.5);
  expect(await get(page, "pc.near")).toBe(0);
});

test("the drawings folder walks you to the wall", async ({ page }) => {
  await enter(page);
  await page.waitForFunction(() => document.documentElement.dataset.places === "ready");
  await page.getByRole("button", { name: "Use the old computer" }).press("Enter");
  await run(page, 1.5);
  await folder(page, "drawings").click();
  await expect.poll(() => get(page, "walk.goal")).toBe(1);
  await run(page, 4);
  expect(await get(page, "walk.place")).toBe(1);
  expect(await get(page, "pc.near")).toBe(0);
  await expect(page.getByRole("button", { name: "back to the desk" })).toBeVisible();
});

test("START has the same folders, and a way out", async ({ page }) => {
  await enter(page);
  await calm(page);
  const sit = page.getByRole("button", { name: "Use the old computer" }), start = page.getByRole("button", { name: "START" });
  await sit.press("Enter");
  await run(page, 1.5);
  await start.press("Enter");
  await expect(start).toHaveAttribute("aria-expanded", "true");
  const menu = page.locator("#menu");
  await expect(menu.getByRole("button")).toHaveText(["about me", "projects", "resume", "drawings", "shut down"]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press("Escape"); // only the menu
  await expect(start).toBeFocused();
  await start.click();
  await menu.getByRole("button", { name: "projects" }).click();
  await expect(menu).toBeHidden();
  await expect(computer(page).locator(".files button")).toHaveCount(4);
  await start.click();
  await menu.getByRole("button", { name: "shut down" }).click();
  await run(page, 1.5);
  await expect(computer(page)).toBeHidden();
  await expect(sit).toBeFocused();
});

test("a click or a tap on the round glass goes to what you see there", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 860 }, hasTouch: true })).newPage();
  // a laptop with a mouse and a touch screen. Something with only a touch screen gets the scrapbook
  await page.addInitScript(() => { const was = window.matchMedia.bind(window); window.matchMedia = (q) => was(/pointer: fine/.test(q) ? "all" : q); });
  await enter(page);
  await calm(page);
  await page.getByRole("button", { name: "Use the old computer" }).press("Enter");
  await run(page, 1.5);
  /** Where the glass shows a point of the page under it: the shader bends the picture by 0.038. */
  const shown = (selector: string, fx = 0.5, fy = 0.5) => page.evaluate(([selector, fx, fy]) => {
    const b = document.querySelector("#screen")!.getBoundingClientRect(), e = document.querySelector(selector as string)!.getBoundingClientRect();
    const p = ((e.left + e.width * (fx as number) - b.left) / b.width) * 2 - 1, q = ((e.top + e.height * (fy as number) - b.top) / b.height) * 2 - 1;
    let u = p, v = q;
    for (let i = 0; i < 20; i++) { u = p / (1 + 0.038 * v * v); v = q / (1 + 0.038 * u * u); }
    return { x: b.left + ((u + 1) / 2) * b.width, y: b.top + ((v + 1) / 2) * b.height };
  }, [selector, fx, fy] as const);
  const title = page.locator("#window-title");
  for (const [fx, fy] of [[0.04, 0.04], [0.96, 0.96]]) {
    const at = await shown("[data-folder=about]", fx, fy);
    await page.mouse.click(at.x, at.y);
    await expect(title).toHaveText("about me");
    const cross = await shown("#shut", 0.9, 0.1);
    await page.mouse.click(cross.x, cross.y);
    await expect(page.locator("#window")).toBeHidden();
  }
  const at = await shown("[data-folder=projects]");
  await page.touchscreen.tap(at.x, at.y);
  await expect(title).toHaveText("projects");
  const file = await shown(".files li:last-child button", 0.5, 0.95);
  await page.touchscreen.tap(file.x, file.y);
  await expect(title).toHaveText("Hack Canada");
});

test("what is thrown at the old computer bounces off it", async ({ page }) => {
  await enter(page);
  await calm(page);
  const furthest = await page.evaluate(() => {
    const { room } = window as any, t = room.toys.toys.find((t: any) => t.name === "cube");
    room.toys.grab(t); room.toys.drop();
    t.body.position.set(-6.3, 2.6, 3); t.body.velocity.set(0, 0, -14); t.idle = 0;
    let z = 3;
    for (let i = 0; i < 40; i++) { room.frame(1 / 20); z = Math.min(z, t.body.position.z); }
    return z;
  });
  expect(furthest).toBeGreaterThan(-1.2); // the glass is at about -0.8
});

test("the resume opens in a new tab, from the computer, from the wall and from the buttons", async ({ page, context }) => {
  await context.route("**/resume.pdf", (r) => r.fulfill({ contentType: "text/plain", body: "resume" }));
  await enter(page);
  await calm(page);
  const opens = async (what: () => Promise<void>) => { const [tab] = await Promise.all([context.waitForEvent("page"), what()]); expect(tab.url()).toContain("/resume.pdf"); await tab.close(); };
  await opens(() => page.getByRole("link", { name: "resume" }).click());
  const { x, y } = await point(page, "resume");
  await opens(() => page.mouse.click(x, y));
  await page.getByRole("button", { name: "Use the old computer" }).press("Enter");
  await run(page, 1.5);
  await opens(() => folder(page, "resume").click());
  expect(page.url()).toContain("/demo/");
});

test("with reduced motion you are at the computer at once", async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1440, height: 860 } });
  await enter(page);
  await page.getByRole("button", { name: "Use the old computer" }).press("Enter");
  await run(page, 0.05);
  expect(await get(page, "pc.near")).toBe(1);
  await folder(page, "projects").click();
  await computer(page).getByRole("button", { name: "Percy" }).click();
  await expect(computer(page).getByRole("heading", { name: "Percy" })).toBeVisible();
  await page.close();
});
