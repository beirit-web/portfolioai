import type { Language } from "../../types.ts";

/** One short sentence per technology, shown in the tooltip of the carousel. */
export const technologyInfo: Record<string, Record<Language, string>> = {
  "Python": {
    de: "Leicht lesbare Programmiersprache für Webserver, Automatisierung und Datenverarbeitung.",
    ru: "Легко читаемый язык программирования для серверов, автоматизации и обработки данных.",
    uk: "Легка для читання мова програмування для серверів, автоматизації та обробки даних.",
  },
  "Django": {
    de: "Python-Framework für Webanwendungen, mit Datenbankzugriff, Anmeldung und Verwaltungsbereich.",
    ru: "Фреймворк на Python для веб-приложений: работа с базой данных, вход и панель управления.",
    uk: "Фреймворк на Python для вебзастосунків: робота з базою даних, вхід і панель керування.",
  },
  "React": {
    de: "JavaScript-Bibliothek, mit der Bedienoberflächen aus wiederverwendbaren Bausteinen entstehen.",
    ru: "Библиотека JavaScript для создания интерфейсов из повторно используемых компонентов.",
    uk: "Бібліотека JavaScript для створення інтерфейсів із багаторазових компонентів.",
  },
  "JavaScript": {
    de: "Programmiersprache des Browsers. Sie macht Webseiten interaktiv.",
    ru: "Язык программирования для браузера. Он делает веб-страницы интерактивными.",
    uk: "Мова програмування для браузера. Вона робить вебсторінки інтерактивними.",
  },
  "Node.js": {
    de: "Laufzeitumgebung, die JavaScript außerhalb des Browsers ausführt, zum Beispiel auf dem Server.",
    ru: "Среда, которая выполняет JavaScript вне браузера, например на сервере.",
    uk: "Середовище, що виконує JavaScript поза браузером, наприклад на сервері.",
  },
  "Express.js": {
    de: "Schlankes Framework für Node.js, mit dem Webserver und Schnittstellen (APIs) gebaut werden.",
    ru: "Лёгкий фреймворк для Node.js, на котором создают веб-серверы и API.",
    uk: "Легкий фреймворк для Node.js, на якому створюють вебсервери та API.",
  },
  "MongoDB": {
    de: "Datenbank, die Daten als flexible Dokumente statt in festen Tabellen speichert.",
    ru: "База данных, которая хранит данные в виде гибких документов, а не в таблицах.",
    uk: "База даних, що зберігає дані як гнучкі документи, а не в таблицях.",
  },
  "PostgreSQL": {
    de: "Zuverlässige relationale Datenbank, die Daten in verknüpften Tabellen speichert.",
    ru: "Надёжная реляционная база данных, которая хранит данные в связанных таблицах.",
    uk: "Надійна реляційна база даних, що зберігає дані у пов’язаних таблицях.",
  },
  "HTML": {
    de: "Auszeichnungssprache für Aufbau und Inhalt einer Webseite.",
    ru: "Язык разметки, который задаёт структуру и содержание веб-страницы.",
    uk: "Мова розмітки, що визначає структуру та вміст вебсторінки.",
  },
  "CSS": {
    de: "Sprache für das Aussehen einer Webseite: Farben, Schriften, Abstände und Anordnung.",
    ru: "Язык оформления веб-страниц: цвета, шрифты, отступы и расположение.",
    uk: "Мова оформлення вебсторінок: кольори, шрифти, відступи та розташування.",
  },
  "Bootstrap": {
    de: "CSS-Framework mit fertigen Bausteinen wie Knöpfen, Formularen und Menüs.",
    ru: "CSS-фреймворк с готовыми элементами: кнопками, формами и меню.",
    uk: "CSS-фреймворк із готовими елементами: кнопками, формами та меню.",
  },
  "Tailwind CSS": {
    de: "CSS-Framework mit kleinen Hilfsklassen, aus denen man ein eigenes Design direkt im HTML zusammensetzt.",
    ru: "CSS-фреймворк с небольшими классами, из которых собирают свой дизайн прямо в HTML.",
    uk: "CSS-фреймворк із невеликими класами, з яких складають власний дизайн просто в HTML.",
  },
};
