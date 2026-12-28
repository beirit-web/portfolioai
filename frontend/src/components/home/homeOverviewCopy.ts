import type { Language } from "../../types.ts";

export interface HomeOverviewCopy {
  referencesIntro: string;
  referencesLink: string;
}

export const homeOverviewCopyFor = (language: Language): HomeOverviewCopy => ({
    de: {
      referencesIntro: "Ausgewählte Referenzen, Demos und Fallbeispiele zeigen Ausgangslage, Umsetzung und konkreten Nutzen.",
      referencesLink: "Alle Projekte",
    },
    ru: {
      referencesIntro: "Выбранные проекты и demo показывают исходную задачу, реализацию и практическую пользу.",
      referencesLink: "Все проекты",
    },
    uk: {
      referencesIntro: "Вибрані проєкти й демо показують початкове завдання, реалізацію та результат.",
      referencesLink: "Усі проєкти",
    },
  })[language];
