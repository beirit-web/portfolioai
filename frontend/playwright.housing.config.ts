import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/housing",
  outputDir: "../runtime/housing-checks/results",
  timeout: 120000,
  expect: { timeout: 10000 },
  forbidOnly: !!process.env.CI,
  // On GitHub a failed test runs once more. If it passes then, the run stays
  // green and names the test as flaky; locally it still fails at once.
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: [
    ["list"],
    ["html", { outputFolder: "../runtime/housing-checks/report", open: "never" }],
    ...(process.env.CI ? [["github"] as ["github"]] : []),
  ],
  use: { locale: "de-DE", contextOptions: { reducedMotion: "reduce" }, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } },
  ],
});
