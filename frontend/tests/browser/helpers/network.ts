import type { BrowserContext } from "@playwright/test";

export async function blockExternalRequests(context: BrowserContext, baseURL: string) {
  const origin = new URL(baseURL).origin;
  // Match external requests only, so later API mocks and local routes keep working.
  await context.route(
    url => ["http:", "https:"].includes(url.protocol) && url.origin !== origin,
    route => route.abort(),
  );
}
