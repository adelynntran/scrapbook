import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Social cards need an absolute image address. Set SITE_URL when the site has a domain,
// for example: SITE_URL=https://example.com npm run build
const siteUrl = (process.env.SITE_URL ?? "").replace(/\/$/, "");

export default defineConfig({
  plugins: [
    react(),
    { name: "site-url", transformIndexHtml: (html) => html.replaceAll("%SITE_URL%", siteUrl) },
  ],
  // demo/ is a second page: the room at night. See demo/README.md.
  build: { rolldownOptions: { input: ["index.html", "demo/index.html"] } },
  test: { include: ["tests/unit/**/*.test.{ts,tsx}"] },
});
