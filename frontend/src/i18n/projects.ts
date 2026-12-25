import de from "virtual:projects-i18n/de";
import { createTranslationStore, detectInitialLanguage } from "./runtime.ts";
import { createI18nHook } from "../hooks/createI18nHook.ts";

const store = createTranslationStore({ de }, {
  ru: () => import("virtual:projects-i18n/ru"),
  uk: () => import("virtual:projects-i18n/uk"),
});

export const useI18n = createI18nHook({ ...store, detectInitialLanguage });
