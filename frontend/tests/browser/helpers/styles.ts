import type { Page } from "@playwright/test";

/* Fügt Test-CSS ein und gibt eine Funktion zurück, die es wieder entfernt.
   Die CSP lässt <style>-Blöcke nur mit der Nonce der Seite zu; ein über CSSOM gebautes
   Stylesheet (adoptedStyleSheets) prüft sie nicht. Es gilt nach allen Stylesheets des
   Dokuments, wie ein Block am Ende des Kopfs. */
export async function addTestStyle(page: Page, content: string) {
  const handle = await page.evaluateHandle((css) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    return sheet;
  }, content);
  return () => handle.evaluate((sheet) => {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet);
  });
}
