import type { HomeConfig } from "../types.ts";

// Django liefert diese Konfiguration, bevor der Einstiegspunkt des Frontends läuft.
export const homeConfig: HomeConfig = globalThis.BEIRIT_HOME_CONFIG || {};

export function getDjangoOrigin() {
  const browserLocation = globalThis.location;
  if (!browserLocation || !/^517\d$/.test(browserLocation.port || "")) return "";
  return `${browserLocation.protocol}//${browserLocation.hostname}:8000`;
}

export const publicPageBaseUrl = homeConfig.publicPageBaseUrl || getDjangoOrigin();
export const publicPageUrl = (path: string) => `${publicPageBaseUrl}${path}`;
