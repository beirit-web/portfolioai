// Markers the checks set in the page under test.
export {};

declare global {
  interface Window {
    contractLCP: number;
    contractPrinted: boolean;
  }
}
