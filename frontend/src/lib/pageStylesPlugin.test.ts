import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { pageStyles } from "./pageStylesPlugin.ts";

const root = new URL("../../", import.meta.url);
const pages = ["/", "/projekte", "/projekte/vertragsgenerator", "/ueber-mich", "/kontakt", "/kompetenzen", "/wetter"];

test("every page gets existing styles, including the header", () => {
  for (const page of pages) {
    const files = pageStyles(page).map(({ href }) => new URL(href.slice(1), root));
    for (const file of files) assert.ok(existsSync(file), `${page}: ${file.pathname}`);
    assert.match(
      files.map((file) => file.pathname + readFileSync(file, "utf8")).join("\n"),
      /header-nav\.css/,
      page,
    );
  }
});

test("query strings and trailing slashes do not change the page", () => {
  for (const page of pages.slice(1)) {
    assert.deepEqual(pageStyles(`${page}/?lang=ru`), pageStyles(page));
  }
  assert.deepEqual(pageStyles("/?lang=ru"), pageStyles("/"));
});

test("pages use the same style entries as the Django template", () => {
  const template = readFileSync(new URL("../server/templates/pages/index.html", root), "utf8");
  for (const page of pages) {
    for (const { href } of pageStyles(page)) assert.ok(template.includes(`'${href.slice(1)}'`), href);
  }
});
