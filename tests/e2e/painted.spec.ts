import { expect, test } from "@playwright/test";
import { enterRoom, open, PAGES } from "./helpers";

// Chrome once left out whole lines of text when the graphics card drew the page, although they were
// in the document and nothing covered them. So this looks at the pixels: hiding a line of text has
// to change the picture where that line is.
for (const spread of [...PAGES, "contact", "room"]) {
  test(`${spread}: every line of text is really painted`, async ({ page, isMobile }) => {
    test.skip(spread === "room" && isMobile, "phones have no room");
    const inFront = spread === "contact" || spread === "room";
    await open(page, inFront ? "cover" : spread, spread === "room" ? "?paper-room" : "");
    if (spread === "contact") await page.getByRole("button", { name: "Contact" }).click();
    if (spread === "room") {
      await enterRoom(page);
      // Only the lettering counts, and the scene moves.
      await page.addStyleTag({ content: ".room canvas { visibility: hidden; }" });
    }
    await page.addStyleTag({ content: "*, *::before, *::after { animation: none !important; transition: none !important; }" });
    await page.waitForLoadState("networkidle");

    const lines = await page.evaluate((root) => {
      const found: { text: string; x: number; y: number; width: number; height: number }[] = [];
      for (const top of document.querySelectorAll(root)) {
        const texts = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
        for (let n = texts.nextNode(); n; n = texts.nextNode()) {
          if (!n.textContent!.trim() || n.parentElement!.closest(".unseen, [hidden]")) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const b of range.getClientRects()) {
            if (b.width > 4) found.push({ text: n.textContent!, x: b.x + scrollX, y: b.y + scrollY, width: b.width, height: b.height });
          }
        }
      }
      return found;
    }, spread === "contact" ? "dialog" : spread === "room" ? ".room, .ribbon" : "main, .ribbon, .tabs, .room-switch");
    expect(lines.length).toBeGreaterThan(5);

    const fullPage = !inFront;
    const shown = (await page.screenshot({ fullPage })).toString("base64");
    await page.addStyleTag({ content: "* { color: transparent !important; text-shadow: none !important; text-decoration: none !important; }" });
    const hidden = (await page.screenshot({ fullPage })).toString("base64");

    const missing = await page.evaluate(async ({ shown, hidden, lines }) => {
      const pixels = async (png: string) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
        const canvas = new OffscreenCanvas(image.width, image.height);
        const c = canvas.getContext("2d", { willReadFrequently: true })!;
        c.drawImage(image, 0, 0);
        return c;
      };
      const [a, b] = [await pixels(shown), await pixels(hidden)];
      const scale = devicePixelRatio;
      return lines.filter((line) => {
        // Four parts of the line, because it can also be cut off halfway. The tabs' text runs downwards.
        const down = line.height > line.width;
        const long = Math.max(line.width, line.height) / 4;
        const parts = long < 10 ? 1 : 4;
        return Array.from({ length: parts }, (_, part) => part).some((part) => {
          const size = (long * 4) / parts;
          const x = line.x + (down ? 0 : part * size);
          const y = line.y + (down ? part * size : 0);
          const [width, height] = down ? [line.width, size] : [size, line.height];
          const box = [(x * scale) | 0, (y * scale) | 0, Math.ceil(width * scale), Math.ceil(height * scale)] as const;
          const [p, q] = [a.getImageData(...box).data, b.getImageData(...box).data];
          let changed = 0;
          for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) > 60) changed++;
          return changed < (p.length / 4) * 0.012;
        });
      }).map((line) => line.text);
    }, { shown, hidden, lines });
    expect(missing).toEqual([]);
  });
}
