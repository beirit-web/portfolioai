import type { Language } from "../../types.ts";

export interface HomeOverviewCopy {
  referencesIntro: string;
  referencesLink: string;
}

export const homeOverviewCopyFor = (language: Language): HomeOverviewCopy => ({
    de: {
      referencesIntro: "Ausgewählte Referenzen, Demos und Fallbeispiele zeigen Ausgangslage, Umsetzung und konkreten Nutzen.",
      referencesLink: "Mehr Projekte",
    },
    ru: {
      referencesIntro: "Выбранные проекты и demo показывают исходную задачу, реализацию и практическую пользу.",
      referencesLink: "Больше проектов",
    },
    uk: {
      referencesIntro: "Вибрані проєкти й демо показують початкове завдання, реалізацію та результат.",
      referencesLink: "Більше проєктів",
    },
  })[language];
