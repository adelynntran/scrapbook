import { defineConfig, devices } from "@playwright/test";

const GPU = ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])];
const PORT = 4173;
// Set BASE_URL to test a server that is already running, for example to run projects side by side.
const running = process.env.BASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 4,
  reporter: "list",
  use: { baseURL: running ?? `http://localhost:${PORT}` },
  // Tests run on the real build.
  webServer: running ? undefined : {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
  projects: [
    { name: "desktop", testMatch: /(desktop|keyboard|everywhere|room-switch)\.spec/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 860 } } },
    { name: "desktop-safari", testMatch: /(desktop|keyboard|everywhere|room-switch)\.spec/, use: { ...devices["Desktop Safari"], viewport: { width: 1280, height: 720 } } },
    { name: "phone", testMatch: /(phone|touch|everywhere)\.spec/, use: { ...devices["Pixel 7"] } },
    { name: "phone-safari", testMatch: /(phone|everywhere)\.spec/, use: { ...devices["iPhone 14"] } },
    // Other tests draw in software. These use the graphics card, as visitors' browsers do.
    { name: "gpu", testMatch: /painted\.spec/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2, launchOptions: { args: GPU } } },
    { name: "gpu-phone", testMatch: /painted\.spec/, use: { ...devices["Pixel 7"], launchOptions: { args: GPU } } },
    { name: "room", testMatch: /room\.spec/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 860 }, launchOptions: { args: GPU } } },
    { name: "room-safari", testMatch: /room\.spec/, use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 860 } } },
    { name: "night", testMatch: /night\.spec/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 860 }, launchOptions: { args: GPU } } },
    { name: "night-safari", testMatch: /night\.spec/, use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 860 } } },
    { name: "reduced-motion", testMatch: /reduced-motion\.spec/, use: { ...devices["Desktop Chrome"], contextOptions: { reducedMotion: "reduce" } } },
  ],
});
