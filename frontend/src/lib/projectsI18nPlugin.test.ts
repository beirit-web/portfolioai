import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import type { LocaleData } from "../i18n/runtime.ts";
import type { Language, ProjectItem } from "../types.ts";
import { createProjectsPresentationCatalog, projectsI18nPlugin, selectProjectsTranslations } from "./projectsI18nPlugin.ts";
import { languageServicesCaseStudy } from "../components/home/portfolio/languageServicesCaseStudy.ts";
import { normalizeApiProject, portfolioProjectPath, portfolioSlugFor, projectPreviewImage, projectTechnologyTags, sortedPortfolioItems } from "../components/home/portfolio/portfolioPresentation.ts";
import { technicalGlossary } from "../components/shared/technicalGlossary.ts";
import { createTranslationStore } from "../i18n/runtime.ts";
import { technologyLogoSrc } from "../components/shared/technologyLogos.ts";
import { fileURLToPath } from "node:url";

const languages: Language[] = ["de", "ru", "uk"];

async function loadLocale(language: Language): Promise<LocaleData> {
  return JSON.parse(await readFile(new URL(`../i18n/locales/${language}.json`, import.meta.url), "utf8"));
}

function overviewSnapshots(items: ProjectItem[], language: Language) {
  return sortedPortfolioItems(items.map(item => languageServicesCaseStudy(item, language))).map(item => ({
    slug: portfolioSlugFor(item),
    title: item.title,
    text: item.overviewText || item.text,
    type: item.type,
    status: item.status,
    path: portfolioProjectPath(item),
    preview: projectPreviewImage(item),
    technologies: projectTechnologyTags(item),
    liveHref: item.category === "case" ? "" : item.liveUrl || item.href || item.localHref || "",
  }));
}

test("compact route translations preserve every language's fallback cards and shell copy", async () => {
  for (const language of languages) {
    const locale = await loadLocale(language);
    const subset = selectProjectsTranslations(locale);
    const fullStore = createTranslationStore({ de: locale });
    const routeStore = createTranslationStore({ de: subset });
    for (const key of ["nav", "footer", "home.hero.eyebrow"]) {
      assert.deepEqual(routeStore.createTranslator("de")(key), fullStore.createTranslator("de")(key), `${language}: ${key}`);
    }
    assert.deepEqual(overviewSnapshots(subset.home.portfolio.items, language), overviewSnapshots(locale.home.portfolio.items, language));
    for (const key of ["services", "contact", "about"]) assert.equal(key in subset.home, false);
    for (const item of subset.home.portfolio.items) {
      for (const key of ["situation", "implementation", "result", "features", "note", "technicalDecision"]) {
        assert.equal(key in item, false, `${language}: ${key} stays on the project page`);
      }
    }
    assert.ok(JSON.stringify(subset).length < JSON.stringify(locale).length * 0.4, `${language}: details and unrelated pages are excluded`);
  }
});

test("compact records preserve localized overview results when combined with API projects", async () => {
  const de = await loadLocale("de");
  const projects = de.home.portfolio.items.map((item: ProjectItem, index: number) => ({
    slug: portfolioSlugFor(item),
    title: item.title,
    text: `API project ${index}`,
    type: "API type",
    category: item.category || "demo",
    href: item.href,
    images: item.images,
    technologies: item.technologies,
    published: item.published,
    sortOrder: item.sortOrder,
  }));
  for (const language of languages) {
    const locale = await loadLocale(language);
    const subset = selectProjectsTranslations(locale);
    const normalizeWith = (items: ProjectItem[]) => {
      const bySlug = new Map(items.map(item => [portfolioSlugFor(item), item] as const));
      return projects.map((project: ProjectItem) => normalizeApiProject(project, bySlug.get(project.slug!), { useLocalizedContent: language !== "de" })!);
    };
    assert.deepEqual(overviewSnapshots(normalizeWith(subset.home.portfolio.items), language), overviewSnapshots(normalizeWith(locale.home.portfolio.items), language));
  }
});

test("the shared translator retains language fallback, replacements, arrays and unknown keys", () => {
  const store = createTranslationStore({
    de: { nav: { home: "Start", greeting: "Hallo {name}, {name}" }, items: ["Beispiel"] },
    ru: { nav: { home: "Главная" } },
  });
  const t = store.createTranslator("ru-RU");
  assert.equal(t("nav.home"), "Главная");
  assert.equal(t("nav.greeting", { name: "Eugen" }), "Hallo Eugen, Eugen");
  assert.deepEqual(t("items"), ["Beispiel"]);
  assert.equal(t("unknown.key"), "unknown.key");
  assert.equal(store.createTranslator("en-US")("nav.home"), "Start");
});

test("concurrent language requests share one load and expose translated route copy", async () => {
  let loads = 0;
  const store = createTranslationStore({ de: { nav: { home: "Start" } } }, {
    uk: async () => {
      loads += 1;
      return { default: { nav: { home: "Головна" } } };
    },
  });
  assert.equal(store.isLanguageLoaded("uk"), false);
  const first = store.ensureLanguage("uk-UA");
  const second = store.ensureLanguage("uk");
  assert.equal(first, second);
  await first;
  assert.equal(loads, 1);
  assert.equal(store.isLanguageLoaded("uk"), true);
  assert.equal(store.createTranslator("uk")("nav.home"), "Головна");
});

test("the emitted presentation catalog retains canonical image, technology and glossary behavior", async () => {
  const locales = Object.fromEntries(await Promise.all(languages.map(async language => [language, await loadLocale(language)])));
  const catalog = JSON.parse(JSON.stringify(createProjectsPresentationCatalog(locales)));
  assert.equal(catalog.schemaVersion, 1);
  assert.deepEqual(Object.keys(catalog.locales), ["de", "ru", "uk"]);
  assert.equal(catalog.locales.de.brand, locales.de.home.hero.eyebrow);
  assert.equal(catalog.locales.de.copy.details, "Projektbericht");
  assert.equal(catalog.locales.ru.copy.details, "Отчёт о проекте");
  assert.equal(catalog.locales.uk.copy.details, "Звіт про проєкт");
  for (const item of locales.de.home.portfolio.items) {
    const slug = portfolioSlugFor(item);
    if (catalog.covers[slug]) assert.deepEqual(catalog.covers[slug], projectPreviewImage(item));
  }
  for (const { name, logo, aliases, rank } of catalog.technologies) {
    assert.ok(Number.isInteger(rank));
    for (const label of [name, ...aliases]) {
      assert.equal(technologyLogoSrc(label), logo ? `/static/images/${logo}` : null);
    }
  }
  for (const [language, entries] of Object.entries<{ pattern: string; flags: string; text: string }[]>(catalog.glossary)) {
    for (const term of ["React + Django", "Python", "responsive", "Fullstack", "ENBT Botanic"]) {
      const projected = entries.find(entry => new RegExp(entry.pattern, entry.flags).test(term))?.text;
      const original = technicalGlossary[language as Language]!.find(entry => entry.pattern.test(term))?.text;
      assert.equal(projected, original);
    }
  }
  assert.equal(catalog.projectOverrides.sprachdienstleistungen.de.status, "Portfolio-Fallstudie");
  assert.equal(catalog.projectOverrides.sprachdienstleistungen.ru.status, "Портфолио-кейс");
  assert.equal(catalog.projectOverrides.sprachdienstleistungen.uk.status, "Кейс портфоліо");
  for (const language of languages) {
    assert.equal(catalog.projectOverrides.sprachdienstleistungen[language].href, "/deutschlive/");
    assert.equal(catalog.projectOverrides.sprachdienstleistungen[language].showContactCta, false);
    assert.deepEqual(catalog.locales[language].detail.modules.sprachdienstleistungen.map((module: { id: string; href: string; external?: boolean }) => [module.id, module.href, module.external]), [
      ["service-demo", "/demos/sprachdienstleistungen/", true],
      ["deutschlive", "/deutschlive/", true],
      ["meine-woerter", "/deutschlive/words", true],
      ["musikplayer", "/deutschlive/recordings", true],
    ]);
    assert.equal(catalog.locales[language].detail.modules["enbt-botanic"][0].href, "/botanic/wetter/");
    assert.equal(catalog.locales[language].detail.modules["enbt-botanic"][0].publicPage, true);
  }
});

interface EmittedCatalog {
  fileName: string;
  source: string;
}

test("the build plugin emits the catalog at its stable backend-consumable path", async () => {
  // Die beiden Hooks direkt aufrufen, ohne einen vollständigen Vite-Build drumherum.
  const plugin = projectsI18nPlugin() as unknown as {
    configResolved(config: { root: string }): void;
    generateBundle(this: { emitFile(asset: EmittedCatalog): void }): Promise<void>;
  };
  plugin.configResolved({ root: fileURLToPath(new URL("../..", import.meta.url)) });
  const emitted: EmittedCatalog[] = [];
  await plugin.generateBundle.call({ emitFile: asset => emitted.push(asset) });
  assert.equal(emitted.length, 1);
  assert.equal(emitted[0].fileName, ".vite/projects-presentation.json");
  assert.equal(JSON.parse(emitted[0].source).schemaVersion, 1);
});
