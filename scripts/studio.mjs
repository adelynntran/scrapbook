// node scripts/studio.mjs [name ...] : photographs the scraps in Chrome (see studio/studio.js) and saves them in public/real.
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "vite";

const only = process.argv.slice(2);
const root = new URL("../", import.meta.url);
const list = new URL("src/content/real.json", root);
const server = await createServer({ server: { port: 5192, strictPort: true }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage();
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.text().slice(0, 1500)));
  const broken = new Promise((_, no) => page.on("pageerror", no));
  broken.catch(() => {});
  let sizes = {};
  try { sizes = JSON.parse(readFileSync(list)); } catch { /* first run */ }
  await page.exposeFunction("save", (name, size, url) => {
    const data = Buffer.from(url.split(",")[1], "base64");
    writeFileSync(new URL(`public/real/${name}.webp`, root), data);
    if (size) sizes[name] = size;
    console.log(name.padEnd(18), `${(data.length / 1000).toFixed(0)} kB`);
  });
  await page.goto(`http://localhost:5192/scripts/studio/index.html?only=${only.join(",")}`);
  await Promise.race([broken, page.waitForFunction("window.done", null, { timeout: 110_000 })]);
  writeFileSync(list, JSON.stringify(sizes, null, 1) + "\n");
} finally {
  await browser.close();
  await server.close();
}
