import type { Language } from "../../types.ts";

// Module links and labels are shared by the client and Django build catalog.
interface ProjectModule {
  id: string;
  href: string;
  external?: boolean;
  publicPage?: boolean;
}

const modules: Record<string, Array<ProjectModule & { labels: Record<Language, string> }>> = {
  sprachdienstleistungen: [
    { id: "calendar-demo-link", href: "#terminkalender",
      labels: { de: "Terminkalender ansehen", ru: "Посмотреть календарь", uk: "Переглянути календар" } },
    { id: "service-demo", href: "/demos/sprachdienstleistungen/", external: true, publicPage: true,
      labels: { de: "Service-Website als Demo öffnen", ru: "Открыть демо сайта языковых услуг", uk: "Відкрити демо сайту мовних послуг" } },
    { id: "deutschlive", href: "/deutschlive/", external: true,
      labels: { de: "DeutschLive öffnen", ru: "Открыть DeutschLive", uk: "Відкрити DeutschLive" } },
    { id: "vokabelbox", href: "/vokabelbox/", external: true,
      labels: { de: "Vokabelbox öffnen", ru: "Открыть Vokabelbox", uk: "Відкрити Vokabelbox" } },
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
