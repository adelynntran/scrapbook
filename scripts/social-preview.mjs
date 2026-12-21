// Photographs the cover for link previews. Run it again after the cover changes: npm run social
import { chromium } from "@playwright/test";
import { preview } from "vite";

const server = await preview({ preview: { port: 4199, strictPort: true } });
const browser = await chromium.launch();
const width = 1524;
const page = await browser.newPage({
  viewport: { width, height: 800 },
  deviceScaleFactor: 1200 / width,
  reducedMotion: "reduce",
});
await page.goto("http://localhost:4199/");
await page.addStyleTag({ content: ".room-switch { display: none }" });
await page.evaluate(() => document.fonts.ready);
await page.waitForLoadState("networkidle");
await page.screenshot({ path: "public/social-preview.png" });
await browser.close();
await server.close();
