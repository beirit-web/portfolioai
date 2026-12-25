type Dictionary = typeof import("./ru.json");

export type Locale = "ru" | "de" | "uk";

const loaders = {
  de: () => import("./de.json"),
  ru: () => import("./ru.json"),
  uk: () => import("./uk.json"),
};
const resolvedDictionaries: Partial<Record<Locale, Dictionary>> = {};
let changeSequence = 0;
const LOCALE_STORAGE_KEY = "deutsch-live-locale";
const LOCALE_COOKIE_KEY = "deutschlive_locale";
let currentLocale: Locale = readInitialLocale();
let currentUi: Dictionary;
const listeners = new Set<(locale: Locale) => void>();

function readInitialLocale(): Locale {
  if (typeof window === "undefined") return "uk";
  const storedLocale = localStorage.getItem(LOCALE_STORAGE_KEY);
  const cookieLocale = document.cookie.split(";").map(value => value.trim())
    .find(value => value.startsWith(`${LOCALE_COOKIE_KEY}=`))?.split("=")[1];
  const locale = isLocale(storedLocale) ? storedLocale : isLocale(cookieLocale) ? cookieLocale : "uk";
  // Ein erster Besuch nutzt schon die Vorgabe des Servers. Nur eine vorhandene Wahl
  // im Browser übernehmen, statt das Cookie bei jedem Seitenaufruf neu zu schreiben.
  if (isLocale(storedLocale) && storedLocale !== cookieLocale) persistLocaleCookie(locale);
  return locale;
}

function persistLocaleCookie(locale: Locale) {
  // Damit der Server beim nächsten Besuch die Metadaten in der gewählten Sprache liefert.
  // In der App selbst bleibt die Wahl in localStorage maßgeblich.
  document.cookie = `${LOCALE_COOKIE_KEY}=${locale}; Path=/deutschlive/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}

export function isLocale(value: unknown): value is Locale {
  return value === "ru" || value === "de" || value === "uk";
}

async function loadLocale(locale: Locale): Promise<Dictionary> {
  return resolvedDictionaries[locale] ?? (resolvedDictionaries[locale] = (await loaders[locale]()).default);
}

export async function prepareInitialLocale() {
  currentUi = await loadLocale(currentLocale);
}

function getUi(locale: Locale = currentLocale): Dictionary {
  const dictionary = resolvedDictionaries[locale];
  if (!dictionary) throw new Error("Locale must be loaded before rendering.");
  return dictionary;
}

export function getLocale() {
  return currentLocale;
}

export async function setLocale(locale: Locale) {
  const sequence = ++changeSequence;
  const dictionary = await loadLocale(locale);
  if (sequence !== changeSequence) return false;
  currentLocale = locale;
  currentUi = dictionary;
  if (typeof window !== "undefined") {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    persistLocaleCookie(locale);
  }
  listeners.forEach((listener) => listener(locale));
  return true;
}

export function subscribeLocale(listener: (locale: Locale) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const availableLocales: Locale[] = ["ru", "de", "uk"];
export const languageNames: Record<Locale, string> = { ru: "Русский", de: "Deutsch", uk: "Українська" };
export const ui = new Proxy({} as ReturnType<typeof getUi>, {
  get(_target, property: keyof ReturnType<typeof getUi>) {
    return currentUi[property];
  }
});
