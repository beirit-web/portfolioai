import type { Page } from "@playwright/test";

/** Liest Server-HTML auf einer leeren Hilfsseite ohne CSP: Die geprüften Seiten verlangen Trusted Types
 *  und nehmen fremden HTML-Text auch von Tests nicht an. */
export async function onBlankPage<Arg, Result>(page: Page, read: (arg: Arg) => Result, arg: Arg): Promise<Result> {
  const blank = await page.context().newPage();
  try {
    return await blank.evaluate(read as (arg: unknown) => Result, arg);
  } finally {
    await blank.close();
  }
}

export async function readMetadata(page: Page, html?: string) {
  const read = (source?: string) => {
    const doc = source ? new DOMParser().parseFromString(source, "text/html") : document;
    const content = (selector: string) => doc.querySelector(selector)?.getAttribute("content");
    return {
      title: doc.title,
      description: content('meta[name="description"]'),
      robots: content('meta[name="robots"]'),
      canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute("href"),
      ogTitle: content('meta[property="og:title"]'),
      ogDescription: content('meta[property="og:description"]'),
      ogUrl: content('meta[property="og:url"]'),
      twitterTitle: content('meta[name="twitter:title"]'),
      twitterDescription: content('meta[name="twitter:description"]'),
      twitterUrl: content('meta[name="twitter:url"]'),
    };
  };
  return html ? onBlankPage(page, read, html) : page.evaluate(read, html);
}
