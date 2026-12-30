// node demo/bake.mjs [passes] [desk|wall|corner] : opens bake.html in Chrome and saves the photographs in demo/plates.
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { createServer } from "vite";

const server = await createServer({ server: { port: 5191, strictPort: true }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage();
  page.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 1500)));
  const broken = new Promise((_, no) => page.on("pageerror", no));
  await page.goto(`http://localhost:5191/demo/bake.html?n=${process.argv[2] ?? 260}&stop=${process.argv[3] ?? ""}`);
  await Promise.race([broken, page.waitForFunction("window.done", null, { timeout: 240_000 })]);
  const { files, lights, seconds } = await page.evaluate("window.result");
  for (const [name, url] of Object.entries(files)) {
    const data = Buffer.from(url.split(",")[1], "base64");
    writeFileSync(new URL(`./plates/${name}`, import.meta.url), data);
    console.log(name, `${(data.length / 1000).toFixed(0)} kB`);
  }
  writeFileSync(new URL("./plates/lights.json", import.meta.url), JSON.stringify(lights));
  console.log(`${seconds.toFixed(0)} s`);
} finally {
  await browser.close();
  await server.close();
}
