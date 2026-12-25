// Markers the tests attach to the Playwright page and to the page under test.
export {};

declare module "playwright-core" {
  interface Page {
    /** Uncaught errors of the page, checked after each test. */
    errors: string[];
    browserErrors: string[];
  }
}

declare global {
  /** Must stay private to its module; a test checks that it is not reachable. */
  var createDocumentContent: unknown;

  interface Window {
    __playingGradeAudio: Set<HTMLMediaElement>;
    checkedTabletop: Element;
    cspViolations: { directive: string; blocked: string; disposition: string; sample: string }[];
    trustedTypes: { createPolicy(name: string, rules: { createHTML(html: string): string }): unknown };
    filterPageMarker: boolean;
    formLayoutShift: number;
    homeLayoutShift: number;
    imprintLayoutShift: number;
    initialApple: Element;
    initialLayoutShifts: number[];
    privacyLayoutShifts: number;
    projectVisibilityEvents: { body: EventTarget; skipped: boolean }[];
    seoDocumentMarker: number;
    serverContractInput: Element;
    untrustedHandlerRan: boolean;
    untrustedScriptRan: boolean;
  }

  // Chromium reports these entries; the standard DOM types do not list them.
  interface PerformanceEntry {
    /** layout-shift */
    value: number;
    hadRecentInput: boolean;
    /** resource */
    initiatorType: string;
    decodedBodySize: number;
  }
}
