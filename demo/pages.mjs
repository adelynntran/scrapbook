// node demo/pages.mjs : photographs the scrapbook's pages and loose pieces, which become the journal in the room.
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { createServer } from "vite";

const PAD = 30, SCALE = 2;
const server = await createServer({ server: { port: 5193, strictPort: true }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1100 }, deviceScaleFactor: SCALE, reducedMotion: "reduce" });
  await page.goto("http://localhost:5193/#cover");
  // one page point is one pixel, and nothing but the page is in the picture
  await page.addStyleTag({ content: `html,body{background:none!important} body::before,body::after,.ribbon,.tabs,.room-link,.turn{display:none!important}
    .desk{--paper-w:1200px!important;--u:1px!important} .notebook{margin:120px 0!important} .alone .spread::before{display:none} .alone .scrap:not(.me),.flat .scrap:not(.is-window):not(.is-handwriting){visibility:hidden}` });
  const save = async (name, png, quality) => {
    const url = await page.evaluate(async ([data, q]) => {
      const i = await createImageBitmap(await (await fetch(data)).blob()), c = new OffscreenCanvas(i.width, i.height);
      c.getContext("2d").drawImage(i, 0, 0);
      const f = new FileReader(); f.readAsDataURL(await c.convertToBlob({ type: "image/webp", quality: q }));
      return new Promise((ok) => (f.onload = () => ok(f.result)));
    }, [`data:image/png;base64,${png.toString("base64")}`, quality]);
    const data = Buffer.from(url.split(",")[1], "base64");
    writeFileSync(new URL(`./pages/${name}.webp`, import.meta.url), data);
    return data.length;
  };
  const linksIn = (el) => el.evaluate((e) => {
    const box = e.getBoundingClientRect();
    return [...e.querySelectorAll("a")].map((a) => {
      const b = a.getBoundingClientRect();
      return { href: a.getAttribute("href"), text: a.textContent, x: b.x - box.x, y: b.y - box.y, w: b.width, h: b.height };
    });
  });
  const out = { spreads: [], letter: null };
  let bytes = 0;
  for (const id of ["cover", "about", "projects"]) {
    await page.evaluate((h) => { location.hash = h; }, id);
    const spread = page.locator(`[data-spread="${id}"]`);
    await spread.waitFor();
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
    await page.waitForTimeout(500);
    const at = await spread.boundingBox();
    await page.evaluate(() => document.activeElement.blur());
    await page.evaluate(() => { document.body.className = "flat"; });
    for (const [side, x] of [["left", 0], ["right", 600]]) bytes += await save(`${id}-${side}`, await page.screenshot({ clip: { x: at.x + x, y: at.y, width: 600, height: 760 } }), 0.84);
    const pieces = [];
    for (const el of await spread.locator(".scrap:not(.is-window):not(.is-handwriting)").all()) {
      const it = await el.evaluate((e) => {
        document.body.className = "alone"; e.classList.add("me");
        const s = getComputedStyle(e), n = (k) => parseFloat(s.getPropertyValue(k));
        const was = e.getAttribute("style");
        e.style.transform = "none"; e.style.left = "200px"; e.style.top = "100px";
        const b = e.getBoundingClientRect();
        return { was, id: e.dataset.scrap, fixed: !e.hasAttribute("data-movable"), x: n("--x"), y: n("--y"), turn: n("--turn"), z: +e.style.zIndex, w: e.offsetWidth, h: e.offsetHeight, left: b.x, top: b.y };
      });
      const { was, left, top, ...piece } = it;
      bytes += await save(it.id, await page.screenshot({ omitBackground: true, clip: { x: left - PAD, y: top - PAD, width: it.w + 2 * PAD, height: it.h + 2 * PAD } }), 0.86);
      pieces.push({ ...piece, links: await linksIn(el) });
      await el.evaluate((e, w) => { e.setAttribute("style", w); e.classList.remove("me"); document.body.className = ""; }, was);
    }
    out.spreads.push({ id, pieces });
  }
  // the letter with the contact details
  await page.addStyleTag({ content: ".letter::backdrop{background:none!important}.letter-close,.desk{display:none!important}.letter-paper{transform:none!important}.letter-paper::before{filter:none!important}.ribbon{display:flex!important;visibility:hidden}.ribbon *{visibility:visible;opacity:0}" });
  await page.getByRole("button", { name: "Contact" }).click();
  const letter = page.locator(".letter-paper"), b = await letter.boundingBox();
  await page.evaluate(() => document.activeElement.blur());
  await page.waitForTimeout(300);
  bytes += await save("letter", await page.screenshot({ omitBackground: true, clip: { x: b.x - PAD, y: b.y - PAD, width: b.width + 2 * PAD, height: b.height + 2 * PAD } }), 0.88);
  out.letter = { w: b.width, h: b.height, links: await linksIn(letter) };
  writeFileSync(new URL("./pages/pages.json", import.meta.url), JSON.stringify({ pad: PAD, ...out }, (k, v) => (typeof v === "number" ? +v.toFixed(1) : v), 1) + "\n");
  console.log(`${out.spreads.flatMap((s) => s.pieces).length} pieces, ${(bytes / 1000).toFixed(0)} kB`);
} finally {
  await browser.close();
  await server.close();
}
