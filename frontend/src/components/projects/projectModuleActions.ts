import type { Language } from "../../types.ts";

// Modul-Links und -Beschriftungen teilen sich Browser und der Django-Build-Katalog.
interface ProjectModule {
  id: string;
  href: string;
  external?: boolean;
  publicPage?: boolean;
}

const modules: Record<string, Array<ProjectModule & { labels: Record<Language, string> }>> = {
  sprachdienstleistungen: [
    { id: "service-demo", href: "/demos/sprachdienstleistungen/", external: true, publicPage: true,
      labels: { de: "Service-Website als Demo öffnen", ru: "Открыть демо сайта языковых услуг", uk: "Відкрити демо сайту мовних послуг" } },
    { id: "deutschlive", href: "/deutschlive/", external: true,
      labels: { de: "DeutschLive öffnen", ru: "Открыть DeutschLive", uk: "Відкрити DeutschLive" } },
    { id: "meine-woerter", href: "/deutschlive/words", external: true,
      labels: { de: "Meine Wörter öffnen", ru: "Открыть «Мои слова»", uk: "Відкрити «Мої слова»" } },
    { id: "musikplayer", href: "/deutschlive/recordings", external: true,
      labels: { de: "Meine Aufnahmen öffnen", ru: "Мои записи", uk: "Мої записи" } },
  ],
  "enbt-botanic": [
    { id: "wetter", href: "/botanic/wetter/", publicPage: true,
      labels: { de: "Wetter öffnen", ru: "Открыть погоду", uk: "Відкрити погоду" } },
  ],
};

export function projectModuleActions(slug: string, language: Language = "de"): Array<ProjectModule & { label: string }> {
  return (modules[slug] || []).map(({ labels, ...module }) => ({
    ...module, label: labels[language] || labels.de,
  }));
}
