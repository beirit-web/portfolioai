import type { Language } from "../../types.ts";

export interface HomeOverviewCopy {
  learnMore: string;
  referencesIntro: string;
  referencesLink: string;
}

export const homeOverviewCopyFor = (language: Language): HomeOverviewCopy => ({
    de: {
      learnMore: "Mehr",
      referencesIntro: "Ausgewählte Referenzen, Demos und Fallbeispiele zeigen Ausgangslage, Umsetzung und konkreten Nutzen.",
      referencesLink: "Mehr Projekte",
    },
    ru: {
      learnMore: "Еще",
      referencesIntro: "Выбранные проекты и demo показывают исходную задачу, реализацию и практическую пользу.",
      referencesLink: "Больше проектов",
    },
    uk: {
      learnMore: "Докладніше",
      referencesIntro: "Вибрані проєкти й демо показують початкове завдання, реалізацію та результат.",
      referencesLink: "Більше проєктів",
    },
  })[language];
