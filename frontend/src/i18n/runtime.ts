import type { Language, Translate } from "../types.ts";

/** Die Sprachdateien unterscheiden sich im Detail, daher werden Einträge über typisierte Schlüssel gelesen. */
export type LocaleData = Record<string, any>;
type LocaleLoader = () => Promise<{ default: LocaleData }>;

export const SUPPORTED_LANGUAGES: readonly string[] = ["de", "ru", "uk"] satisfies Language[];
export const DEFAULT_LANGUAGE: Language = "de";

export function normalizeLanguage(value: unknown): Language;
export function normalizeLanguage(value: unknown, fallback: ""): Language | "";
export function normalizeLanguage(value: unknown, fallback: Language | "" = DEFAULT_LANGUAGE): Language | "" {
  const lang = String(value || "").slice(0, 2).toLowerCase();
  return SUPPORTED_LANGUAGES.includes(lang) ? lang as Language : fallback;
}

export function getNestedValue(source: LocaleData | undefined, key: string): unknown {
  return String(key || "")
    .split(".")
    .filter(Boolean)
    .reduce<any>((value, part) => (value == null ? undefined : value[part]), source);
}

export function detectInitialLanguage(): Language {
  if (typeof window === "undefined") return DEFAULT_LANGUAGE;

  const browserLanguages = [...(navigator.languages || []), navigator.language].filter(Boolean);
  const browserLanguage = browserLanguages
    .map((lang) => normalizeLanguage(lang, ""))
    .find(Boolean);
  if (browserLanguage) return browserLanguage;

  return DEFAULT_LANGUAGE;
}

export function createTranslationStore(
  initialTranslations: { de: LocaleData } & Partial<Record<Language, LocaleData>>,
  languageLoaders: Partial<Record<Language, LocaleLoader>> = {},
) {
  const translations: { de: LocaleData } & Partial<Record<Language, LocaleData>> = { ...initialTranslations };
  const languagePromises = new Map<Language, Promise<LocaleData>>();

  function createTranslator(language: string): Translate {
    const lang = normalizeLanguage(language);

    return function t<T>(key: string, replacements: Record<string, unknown> = {}): T {
      const value = getNestedValue(translations[lang], key) ?? getNestedValue(translations.de, key);

      if (value === undefined) {
        if (import.meta.env?.DEV) {
          console.warn(`Missing translation key: ${key}`);
        }
        return key as T;
      }

      if (typeof value !== "string") return value as T;

      return Object.entries(replacements).reduce<string>(
        (text, [name, replacement]) => text.replaceAll(`{${name}}`, String(replacement)),
        value,
      ) as T;
    };
  }

  function isLanguageLoaded(language: string) {
    const lang = normalizeLanguage(language);
    return Boolean(translations[lang]);
  }

  function ensureLanguage(language: string): Promise<LocaleData> {
    const lang = normalizeLanguage(language);
    if (translations[lang]) return Promise.resolve(translations[lang]);
    const loader = languageLoaders[lang];
    if (!loader) return Promise.resolve(translations.de);
    if (!languagePromises.has(lang)) {
      languagePromises.set(
        lang,
        Promise.resolve().then(loader).then((module) => {
          translations[lang] = module.default;
          return module.default;
        }).catch((error) => {
          languagePromises.delete(lang);
          throw error;
        }),
      );
    }
    return languagePromises.get(lang)!;
  }

  return { translations, createTranslator, isLanguageLoaded, ensureLanguage };
}
