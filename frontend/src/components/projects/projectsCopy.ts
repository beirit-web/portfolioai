import type { Language } from "../../types.ts";

export const PROJECTS_OVERVIEW_COPY: Record<Language, Record<"title" | "intro" | "details" | "live" | "technologies" | "empty", string>> = {
  de: {
    title: "Projekte",
    intro: "Entdecken Sie weitere Webprojekte, Anwendungen, Tools und Softwarelösungen. Viele Projekte können direkt angesehen oder ausprobiert werden.",
    details: "Projektbericht",
    live: "Demo öffnen",
    technologies: "Technologien",
    empty: "Aktuell sind keine veröffentlichten Projekte vorhanden.",
  },
  ru: {
    title: "Проекты",
    intro: "Посмотрите другие web-проекты, приложения, инструменты и программные решения. Многие проекты можно открыть или сразу попробовать.",
    details: "Отчёт о проекте",
    live: "Открыть демо",
    technologies: "Технологии",
    empty: "Пока нет опубликованных проектов.",
  },
  uk: {
    title: "Проєкти",
    intro: "Вебзастосунки, інструменти та навчальні проєкти. Перегляньте реалізацію або відкрийте демо.",
    details: "Звіт про проєкт",
    live: "Відкрити демо",
    technologies: "Технології",
    empty: "Наразі немає опублікованих проєктів.",
  },
};
