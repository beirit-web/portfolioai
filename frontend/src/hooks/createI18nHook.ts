import React from "react";
import type { createTranslationStore } from "../i18n/runtime.ts";
import type { Language } from "../types.ts";

type I18nSource = Pick<ReturnType<typeof createTranslationStore>, "createTranslator" | "ensureLanguage" | "isLanguageLoaded">
  & { detectInitialLanguage: () => Language };

export function createI18nHook(i18n: I18nSource) {
  return function useI18n() {
    const { createTranslator, detectInitialLanguage, ensureLanguage, isLanguageLoaded } = i18n;
    const [language] = React.useState(detectInitialLanguage);
    const [translationVersion, setTranslationVersion] = React.useState(0);
    const [loaded, setLoaded] = React.useState(() => isLanguageLoaded(language));

    React.useEffect(() => {
      if (isLanguageLoaded(language)) return undefined;
      let active = true;
      let pending = false;
      let retryTimer: ReturnType<typeof setTimeout> | undefined;
      let failures = 0;
      const load = () => {
        if (!active || pending || isLanguageLoaded(language)) return;
        pending = true;
        ensureLanguage(language).then(() => {
          if (!active) return;
          setLoaded(true);
          setTranslationVersion((version) => version + 1);
        }).catch(() => {
          // Deutsche Inhalte nutzbar halten und einen vorübergehenden Downloadfehler erneut versuchen.
          // Weitere Versuche folgen Verbindungs- oder Fokuswechseln statt in einer Schleife.
          if (active && failures++ === 0) retryTimer = setTimeout(load, 1000);
        }).finally(() => { pending = false; });
      };
      const onVisibility = () => { if (document.visibilityState === "visible") load(); };
      load();
      addEventListener("online", load);
      addEventListener("focus", load);
      document.addEventListener("visibilitychange", onVisibility);
      return () => {
        active = false;
        clearTimeout(retryTimer);
        removeEventListener("online", load);
        removeEventListener("focus", load);
        document.removeEventListener("visibilitychange", onVisibility);
      };
    }, [language]);

    const t = React.useMemo(() => createTranslator(language), [language, translationVersion]);

    React.useEffect(() => {
      document.documentElement.lang = loaded ? language : "de";
    }, [language, loaded]);

    return { language, t };
  };
}
