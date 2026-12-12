import type { HtmlTagDescriptor, Plugin } from "vite";

type PageStyle = { href: string; media?: string };

const header: PageStyle = { href: "/src/header-nav.css" };

// Keep this selection in sync with server/templates/pages/index.html: Django
// loads separate styles per page, and the Vite preview has to look the same.
export function pageStyles(url: string): PageStyle[] {
  const route = new URL(url, "http://localhost").pathname.replace(/\/+$/, "") || "/";
  if (route === "/" || route === "/index.html") return [{ href: "/src/home-rendering.css" }];
  if (route === "/projekte") return [{ href: "/src/projects-page.css" }, header];
  if (route.startsWith("/projekte/")) {
    return [
      { href: "/src/project-detail-page.css" },
      { href: "/src/project-detail-rendering.css" },
      header,
    ];
  }
  if (route === "/ueber-mich") {
    return [{ href: "/src/about-shell.css" }, { href: "/src/about-page.css" }, header];
  }
  if (route === "/kontakt" || route === "/kompetenzen") {
    return [
      { href: "/src/site.css", media: "(min-width: 48rem)" },
      { href: "/src/mobile-pages.css", media: "(max-width: 47.99rem)" },
      header,
    ];
  }
  return [{ href: "/src/site.css" }, header];
}

export function pageStylesPlugin(): Plugin {
  return {
    name: "portfolio-page-styles",
    apply: "serve",
    transformIndexHtml: {
      order: "pre",
      handler: (_html, context) => pageStyles(context.originalUrl ?? context.path).map(
        ({ href, media }): HtmlTagDescriptor => ({
          tag: "link",
          attrs: { rel: "stylesheet", href, ...(media ? { media } : {}) },
          injectTo: "head",
        }),
      ),
    },
  };
}
