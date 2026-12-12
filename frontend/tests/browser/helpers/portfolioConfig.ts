import type { Page } from "@playwright/test";
import type { HomeConfig } from "../../../src/types.ts";

export async function withoutEmbeddedProjects(page: Page) {
  // Exercise the API/fallback path used when HTML has no project bootstrap.
  // Install this before the template assigns its configuration and JS imports it.
  await page.addInitScript(() => {
    let config: HomeConfig;
    Object.defineProperty(window, "BEIRIT_HOME_CONFIG", {
      configurable: true,
      get() { return config; },
      set(value: HomeConfig) {
        config = { ...value };
        delete config.initialProjects;
      },
    });
  });
}
