import { defineConfig } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const localPython = path.resolve(__dirname, "../server/.venv/bin/python");
const python = fs.existsSync(localPython) ? localPython : "python3";

export default defineConfig({
  testDir: "./tests/browser",
  outputDir: "../runtime/browser-checks/results",
  timeout: 45000,
  expect: { timeout: 10000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // On GitHub a failed test runs once more. If it passes then, the run stays
  // green and names the test as flaky; locally it still fails at once.
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: [
    ["list"],
    ["html", { outputFolder: "../runtime/browser-checks/report", open: "never" }],
    ...(process.env.CI ? [["github"] as ["github"]] : []),
  ],
  use: {
    baseURL: "http://127.0.0.1:8765",
    locale: "de-DE",
    contextOptions: { reducedMotion: "reduce" },
    colorScheme: "light",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } },
  ],
  webServer: [{
    command: `"${python}" ../scripts/run_browser_checks.py`,
    url: "http://127.0.0.1:8765",
    reuseExistingServer: false,
    timeout: 120000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10000 },
  }, {
    // The language services site is a site of its own with stricter headers.
    command: `"${python}" ../scripts/preview_service_preparation.py --port 8768`,
    url: "http://127.0.0.1:8768",
    reuseExistingServer: false,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10000 },
  }],
});
