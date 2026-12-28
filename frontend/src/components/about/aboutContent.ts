import type { Language } from "../../types.ts";

interface AboutContent {
  facts: Record<string, string>;
  intro: string | string[];
  backgroundTitle: string;
  background: string | string[];
  examplesTitle: string;
  examples: Array<{ name: string; href: string; text: string }>;
  workflowTitle: string;
  workflow: string | string[];
  techHint: string;
  nextTitle: string;
  projectsCta: string;
  contactCta: string;
}

export const aboutContents: Record<Language, AboutContent> = {
  de: {
    facts: {
      fullstack: "Full-Stack",
      python: "Python & Django",
      react: "React",
      germany: "Deutschlandweit online",
    },
    intro: "Ich bin Eugen und entwickle Webanwendungen, Softwareprojekte und digitale Werkzeuge.",
    backgroundTitle: "Beruflicher und technischer Hintergrund",
    background: "Meine Grundlage im IT-Bereich ist eine Weiterbildung zum Full-Stack-Webentwickler. Ich arbeite unter anderem mit React, JavaScript, Python und Django und erweitere meine Kenntnisse kontinuierlich, insbesondere in Python und Django.",
    examplesTitle: "Drei Beispiele aus meiner Arbeit",
    examples: [
      { name: "Vertragsgenerator", href: "/projekte/vertragsgenerator", text: "Verträge abschnittsweise ausfüllen und das Ergebnis sofort in der Vorschau sehen. Der fertige Entwurf lässt sich drucken oder als PDF speichern." },
      { name: "Terminkalender", href: "/projekte/sprachdienstleistungen", text: "Besucher sehen freie Zeiten und fragen einen Termin an. Bestätigt wird er danach per E-Mail." },
      { name: "DeutschLive", href: "/deutschlive/", text: "Deutsch lernen mit Dialogen, Übungen und Quiz. Der Lernfortschritt bleibt im Konto gespeichert." },
    ],
    workflowTitle: "Arbeitsweise",
    workflow: "Ich spreche Dinge direkt und verständlich ab. Eine einfache Lösung, die zuverlässig läuft, ist mir lieber als viele Funktionen, die niemand braucht.",
    techHint: "Zeigen oder tippen Sie auf ein Symbol, um mehr zu erfahren.",
    nextTitle: "Projekte und Kontakt",
    projectsCta: "Projekte ansehen",
    contactCta: "Kontakt aufnehmen",
  },
  ru: {
    facts: {
      fullstack: "Full-Stack",
      python: "Python & Django",
      react: "React",
      germany: "Онлайн по Германии",
    },
    intro: "Меня зовут Евгений. Я разрабатываю веб-приложения, программные проекты и цифровые инструменты.",
    backgroundTitle: "Профессиональный и технический опыт",
    background: "Моя основа в ИТ — обучение на full-stack веб-разработчика. В портфолио представлены проекты на React, JavaScript, Python и Django.",
    examplesTitle: "Три примера моей работы",
    examples: [
      { name: "Генератор договоров", href: "/projekte/vertragsgenerator", text: "Договор заполняется по разделам, результат сразу виден в предварительном просмотре. Готовый черновик можно распечатать или сохранить как PDF." },
      { name: "Календарь записи", href: "/projekte/sprachdienstleistungen", text: "Посетители видят свободное время и отправляют запрос на встречу. Подтверждение приходит по электронной почте." },
      { name: "DeutschLive", href: "/deutschlive/", text: "Изучение немецкого с диалогами, упражнениями и тестами. Прогресс сохраняется в аккаунте." },
    ],
    workflowTitle: "Формат работы",
    workflow: "В центре работы — понятные договорённости, поддерживаемые решения и прямое общение без лишних технических терминов.",
    techHint: "Наведите курсор на значок или нажмите на него, чтобы узнать больше.",
    nextTitle: "Проекты и контакт",
    projectsCta: "Посмотреть проекты",
    contactCta: "Связаться со мной",
  },
  uk: {
    facts: {
      fullstack: "Full-Stack",
      python: "Python & Django",
      react: "React",
      germany: "Онлайн по Німеччині",
    },
    intro: "Я Євген. Розробляю вебзастосунки, програмні проєкти та цифрові інструменти.",
    backgroundTitle: "Професійний і технічний досвід",
    background: "Моя основа в ІТ — навчання на Full-Stack веброзробника. Працюю з React, JavaScript, Python і Django та постійно розширюю свої знання.",
    examplesTitle: "Три приклади моєї роботи",
    examples: [
      { name: "Генератор договорів", href: "/projekte/vertragsgenerator", text: "Договір заповнюється за розділами, результат одразу видно в попередньому перегляді. Готову чернетку можна роздрукувати або зберегти як PDF." },
      { name: "Календар запису", href: "/projekte/sprachdienstleistungen", text: "Відвідувачі бачать вільний час і надсилають запит на зустріч. Підтвердження надходить електронною поштою." },
      { name: "DeutschLive", href: "/deutschlive/", text: "Вивчення німецької з діалогами, вправами й тестами. Прогрес зберігається в обліковому записі." },
    ],
    workflowTitle: "Як я працюю",
    workflow: "Зрозумілі домовленості, пряме спілкування та підтримувані технічні рішення допомагають розв'язувати конкретні завдання.",
    techHint: "Наведіть курсор на значок або торкніться його, щоб дізнатися більше.",
    nextTitle: "Проєкти та контакт",
    projectsCta: "Переглянути проєкти",
    contactCta: "Зв’язатися зі мною",
  },
};
