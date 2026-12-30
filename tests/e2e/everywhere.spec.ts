import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { open, PAGES } from "./helpers";

test("resume, projects and contact each take one click from the first screen", async ({ page }) => {
  await open(page);
  const quick = page.getByRole("navigation", { name: "Quick links" });
  for (const name of ["Resume", "Projects", "Contact"]) {
    await expect(quick.getByText(name, { exact: true })).toBeInViewport({ ratio: 1 });
  }

  await quick.getByText("Contact").click();
  const letter = page.getByRole("dialog", { name: "Contact" });
  for (const [name, url] of [
    ["adelynn.tr@gmail.com", "mailto:adelynn.tr@gmail.com"],
    ["github.com/adelynntran", "https://github.com/adelynntran"],
    ["linkedin.com/in/adelynntran810", "https://www.linkedin.com/in/adelynntran810/"],
  ]) {
    await expect(letter.getByRole("link", { name })).toHaveAttribute("href", url);
  }
  await letter.getByRole("button", { name: "Close" }).click();
  await expect(letter).toBeHidden();

  await expect(quick.getByRole("link", { name: "Resume" })).toHaveAttribute("href", "/resume.pdf");
  for (const link of await page.locator('a[href="/resume.pdf"]').all()) await expect(link).toHaveAttribute("target", "_blank");

  await quick.getByText("Projects").click();
  await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
});

test("the resume opens in one click", async ({ page, request }) => {
  const file = await request.get("/resume.pdf");
  expect(file.headers()["content-type"]).toContain("application/pdf");
  expect((await file.body()).subarray(0, 5).toString()).toBe("%PDF-");

  await open(page);
  for (const place of [".ribbon", '[data-scrap="resume-tag"]']) {
    // Browsers in tests download a PDF instead of showing it, so catch the request.
    const asked = page.context().waitForEvent("request", (r) => r.url().endsWith("/resume.pdf"));
    await page.locator(place).getByRole("link", { name: "Resume" }).click();
    await asked;
  }
});

test("the projects tag on the cover works too", async ({ page }) => {
  await open(page);
  await page.locator('[data-scrap="projects-tag"]').getByText("Projects").click();
  await expect(page).toHaveURL(/#projects$/);
});

test("the back button turns the page back", async ({ page }) => {
  await open(page);
  await page.getByRole("navigation", { name: "Pages" }).getByText("About me").click();
  await expect(page.locator('[data-spread="about"]')).toBeVisible();
  await page.goBack();
  await expect(page.locator('[data-spread="cover"]')).toBeVisible();
});

for (const spread of PAGES) {
  test(`${spread}: nothing covers a link, a button or a line of text`, async ({ page }) => {
    await open(page, spread);
    const covered = await page.evaluate(() => {
      const bad: string[] = [];
      // Every line of text, checked at three points.
      const texts = document.createTreeWalker(document.querySelector("main")!, NodeFilter.SHOW_TEXT);
      for (let n = texts.nextNode(); n; n = texts.nextNode()) {
        const parent = n.parentElement!;
        if (!n.textContent!.trim() || parent.closest(".unseen, [hidden], [aria-hidden]")) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const lines = [...range.getClientRects()].map((b) => ({ left: b.left, width: b.width, y: b.top + b.height / 2 + scrollY }));
        for (const box of lines) {
          window.scrollTo(0, box.y - innerHeight / 2);
          const y = box.y - scrollY;
          for (const part of [0.1, 0.5, 0.9]) {
            const x = box.left + box.width * part;
            const own = parent.closest("[data-scrap]")!;
            // Some locked pieces let the pointer through, so look through the whole stack.
            const above = document.elementsFromPoint(x, y).map((el) => el.closest("[data-scrap]")).find(Boolean);
            const passes = getComputedStyle(own).pointerEvents === "none";
            if (above !== own && !passes) bad.push(`"${n.textContent!.slice(0, 30)}" under ${above?.getAttribute("data-scrap")}`);
          }
        }
      }
      window.scrollTo(0, 0);
      return [...new Set(bad)];
    });
    expect(covered).toEqual([]);

    // A trial click fails when something else would receive it.
    for (const target of await page.locator("a:visible, button:not(.handle):visible").all()) {
      await target.click({ trial: true });
    }
  });

  test(`${spread}: no sideways scrolling and nothing hanging off the page`, async ({ page }) => {
    await open(page, spread);
    const spill = await page.evaluate(() => {
      const sheet = document.querySelector("[data-spread]")!.getBoundingClientRect();
      return {
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        off: [...document.querySelectorAll("[data-scrap]")]
          .filter((el) => {
            const b = el.getBoundingClientRect();
            return b.left < sheet.left - 8 || b.right > sheet.right + 8 || b.top < sheet.top - 8 || b.bottom > sheet.bottom + 8;
          })
          .map((el) => el.getAttribute("data-scrap")),
      };
    });
    expect(spill).toEqual({ sideways: 0, off: [] });
  });

  test(`${spread}: passes the axe accessibility checks`, async ({ page }) => {
    await open(page, spread);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
}

test("the contact letter passes the axe accessibility checks", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Contact" }).click();
  const { violations } = await new AxeBuilder({ page }).include("dialog").analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test("no placeholder is left anywhere", async ({ page }) => {
  for (const spread of PAGES) {
    await open(page, spread);
    expect(await page.locator("body").innerText()).not.toMatch(/TODO|placeholder/i);
  }
});

test("only the open page is loaded", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  await open(page);
  expect(asked).toContain("/photos/sea.webp");
  expect(asked.filter((p) => /portrait|puppet|postage|ticket/.test(p))).toEqual([]);
});
