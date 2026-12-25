import * as lucideIcons from "lucide-react";
import { headlineSegments } from "../components/home/hero/headlineSegments.ts";
import { featureIconRules, featureIllustrations } from "../components/home/portfolio/featurePresentation.ts";
import { illustrationImageSrc } from "../components/shared/cardIllustrations.ts";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Plugin } from "vite";
import type { LocaleData } from "../i18n/runtime.ts";
import type { Language, ProjectItem } from "../types.ts";
import { PROJECT_COVERS, PROJECT_OVERVIEW_IMAGE_SIZES, projectDetailImage, projectScreenshotImages, portfolioSlugFor } from "../components/home/portfolio/portfolioPresentation.ts";
import { languageServicesCaseStudy } from "../components/home/portfolio/languageServicesCaseStudy.ts";
import { projectModuleActions } from "../components/projects/projectModuleActions.ts";
import { PROJECTS_OVERVIEW_COPY } from "../components/projects/projectsCopy.ts";
import { technicalGlossary } from "../components/shared/technicalGlossary.ts";
import { TECHNOLOGIES } from "../components/shared/technologyLogos.ts";

const virtualPrefix = "virtual:projects-i18n/";
const internalPrefix = `\0${virtualPrefix}`;
const languages = new Set<Language>(["de", "ru", "uk"]);
// Die React-Typen verbergen die Renderfunktion von forwardRef-Komponenten.
const forwardRefIcons = lucideIcons as unknown as Record<string, { render: (props: object, ref: null) => { props: { iconNode: unknown } } }>;
const overviewFields = [
  "slug", "title", "text", "overviewText", "type", "status", "category", "href", "liveUrl",
  "localHref", "images", "technologies", "tags", "published", "sortOrder", "orderIndex",
];

function selectProjectOverviewRecord(item: ProjectItem) {
  const record = Object.fromEntries(overviewFields
    .filter(key => Object.hasOwn(item, key))
    .map(key => [key, item[key as keyof ProjectItem]]));
  return { ...record, slug: portfolioSlugFor(item) };
}

// Beide Renderwege teilen ihre Texte mit der vollständigen Anwendung. Die Teilmenge
// für die Übersicht entsteht aus den maßgeblichen Sprachdateien statt aus einer weiteren Datei.
export function selectProjectsTranslations(locale: LocaleData) {
  return {
    nav: locale.nav,
    footer: locale.footer,
    home: {
      hero: { eyebrow: locale.home.hero.eyebrow },
      portfolio: { items: locale.home.portfolio.items.map(selectProjectOverviewRecord) },
    },
  };
}

export function createProjectsPresentationCatalog(locales: Record<string, LocaleData>) {
  return {
    schemaVersion: 1,
    imageSizes: PROJECT_OVERVIEW_IMAGE_SIZES,
    covers: PROJECT_COVERS,
    detailImages: Object.fromEntries(Object.keys(PROJECT_COVERS).map(slug => [slug, {
      hero: projectDetailImage({ slug }), screenshots: projectScreenshotImages({ slug }),
    }])),
    featureRules: featureIconRules.map(rule => ({ icon: rule.icon,
      patterns: rule.patterns.map(pattern => ({ pattern: pattern.source, flags: pattern.flags })),
    })),
    featureIllustrations: Object.fromEntries(Object.entries(featureIllustrations).map(([icon, name]) => [icon, illustrationImageSrc(name, "feature")])),
    // Das forwardRef-Rendern liefert nur die SVG-Beschreibung; es hängt kein Symbol ein
    // und führt keine Hooks aus. Gespeichert werden Vektor-Grundformen, kein ausführbares HTML.
    featureIconNodes: Object.fromEntries(featureIconRules.map(rule => rule.icon).concat("Star", "CheckCircle2")
      .filter(name => forwardRefIcons[name]).map(name => [name, forwardRefIcons[name].render({}, null).props.iconNode])),
    technologies: TECHNOLOGIES.map(([name, logo, aliases = []], rank) => ({
      name, logo: logo || null, aliases, rank,
    })),
    glossary: Object.fromEntries(Object.entries(technicalGlossary).map(([language, entries]) => [
      language,
      entries.map(({ pattern, text }) => ({ pattern: pattern.source, flags: pattern.flags, text })),
    ])),
    locales: Object.fromEntries([...languages].map(language => {
      const locale = locales[language];
      const subset = selectProjectsTranslations(locale);
      return [language, {
        nav: subset.nav,
        footer: subset.footer,
        brand: subset.home.hero.eyebrow,
        hero: { ...locale.home.hero, headlineSegments: headlineSegments(locale.home.hero.headline) },
        copy: PROJECTS_OVERVIEW_COPY[language],
        items: subset.home.portfolio.items,
        detail: {
          modules: Object.fromEntries(Object.keys(PROJECT_COVERS).map(slug => [slug, projectModuleActions(slug, language)])),
          copy: Object.fromEntries(Object.entries(locale.home.portfolio).filter(([key, value]) => key !== "items" && typeof value === "string")),
          items: (locale.home.portfolio.items as ProjectItem[]).map(item => ({ ...item, slug: portfolioSlugFor(item) })),
        },
      }];
    })),
    projectOverrides: {
      sprachdienstleistungen: Object.fromEntries([...languages].map(language => [
        language, languageServicesCaseStudy({ slug: "sprachdienstleistungen" }, language),
      ])),
    },
  };
}

export function projectsI18nPlugin(): Plugin {
  let localesDirectory: string;
  const localePathFor = (language: string) => path.join(localesDirectory, `${language}.json`);
  const loadLocale = async (language: string): Promise<LocaleData> => JSON.parse(await readFile(localePathFor(language), "utf8"));

  return {
    name: "projects-route-translations",
    configResolved(config) {
      localesDirectory = path.resolve(config.root, "src/i18n/locales");
    },
    buildStart() {
      for (const language of languages) this.addWatchFile(localePathFor(language));
    },
    resolveId(id) {
      if (!id.startsWith(virtualPrefix)) return null;
      const language = id.slice(virtualPrefix.length);
      return languages.has(language as Language) ? `${internalPrefix}${language}` : null;
    },
    async load(id) {
      if (!id.startsWith(internalPrefix)) return null;
      const language = id.slice(internalPrefix.length);
      if (!languages.has(language as Language)) return null;
      this.addWatchFile(localePathFor(language));
      return `export default ${JSON.stringify(selectProjectsTranslations(await loadLocale(language)))};`;
    },
    async generateBundle() {
      const locales = Object.fromEntries(await Promise.all([...languages].map(async language => [
        language, await loadLocale(language),
      ])));
      this.emitFile({
        type: "asset",
        fileName: ".vite/projects-presentation.json",
        source: JSON.stringify(createProjectsPresentationCatalog(locales)),
      });
    },
  };
}
