import type { Page } from "@playwright/test";

/** Unfolds the filters above the housing results. */
export async function openHousingFilters(page: Page) {
  await page.getByRole("button", { name: "Filter", exact: true }).click();
}
