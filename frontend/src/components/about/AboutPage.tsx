import React from "react";
import type { Language, Translate } from "../../types.ts";
import { ArrowLeft, ArrowRight, CheckCircle2, Database, Pause, Play } from "lucide-react";
import AboutFactIcon from "./AboutFactIcon.tsx";
import TechnologyIcon from "../shared/TechnologyIcon.tsx";
import { technologyInfo } from "./technologyInfo.ts";

const aboutPortraitUrl = "/static/images/eugen-360.webp";
const aboutPortraitSrcSet = [
  "/static/images/eugen-360.webp 360w",
  "/static/images/eugen-540.webp 540w",
].join(", ");
const aboutPortraitFallbackUrl = "/static/images/eugen.png";

interface AboutContent {
  facts: Record<string, string>;
  intro: string | string[];
  backgroundTitle: string;
  background: string | string[];
  examplesTitle: string;
  examples: Array<{ name: string; href: string; text: string }>;
  workflowTitle: string;
  workflow: string | string[];
  techStack?: string[];
  valuesTitle: string;
  values: string[];
  hobbyTitle: string;
  hobbyEyebrow: string;
  hobbyVideoTitle: string;
  hobbyVideoText: string;
  techHint: string;
  nextTitle: string;
  projectsCta: string;
  contactCta: string;
  languageServicesTitle?: string;
  languageServices?: string | string[];
  languageServiceItems?: string[];
  languageServiceNote?: string;
}

const carouselLabels: Record<Language, { previous: string; next: string; pause: string; resume: string }> = {
  de: { previous: "Vorherige Technologie", next: "Nächste Technologie", pause: "Automatischen Wechsel pausieren", resume: "Automatischen Wechsel fortsetzen" },
  ru: { previous: "Предыдущая технология", next: "Следующая технология", pause: "Приостановить автоматическую смену", resume: "Возобновить автоматическую смену" },
  uk: { previous: "Попередня технологія", next: "Наступна технологія", pause: "Призупинити автоматичну зміну", resume: "Продовжити автоматичну зміну" },
};

// Neighbours farther away than this are hidden, so they can change sides unseen.
const visibleNeighbours = 3;

function TechnologyCarousel({ items, language, title }: { items: string[]; language: Language; title: string }) {
  const carouselRef = React.useRef<HTMLDivElement>(null);
  const swipeStart = React.useRef<number | null>(null);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [infoIndex, setInfoIndex] = React.useState<number | null>(null);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [isPaused, setIsPaused] = React.useState(false);
  const [isHovered, setIsHovered] = React.useState(false);
  const [hasFocus, setHasFocus] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [isInView, setIsInView] = React.useState(false);
  const labels = carouselLabels[language] || carouselLabels.de;
  const isRotating = !isPaused && !reducedMotion && !isHovered && !hasFocus && infoIndex === null && isInView;

  const showInfo = (index: number) => {
    clearTimeout(closeTimer.current);
    setInfoIndex(technologyInfo[items[index]] ? index : null);
  };
  // The short delay lets the pointer travel onto the tooltip itself.
  // Only its own tooltip is closed: a tap on a neighbour opens the next one first.
  const hideInfoSoon = (index: number) => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setInfoIndex(current => (current === index ? null : current)), 150);
  };

  const move = React.useCallback((direction: number) => {
    setInfoIndex(null);
    setActiveIndex(index => (index + direction + items.length) % items.length);
  }, [items.length]);

  React.useEffect(() => {
    if (!window.IntersectionObserver) {
      setIsInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(entries => {
      // Several changes can arrive together; only the latest is current.
      setIsInView(entries[entries.length - 1].isIntersecting);
    });
    if (carouselRef.current) observer.observe(carouselRef.current);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  React.useEffect(() => {
    if (!isRotating) return undefined;
    const intervalId = setInterval(() => move(1), 2600);
    return () => clearInterval(intervalId);
  }, [isRotating, move]);

  React.useEffect(() => () => clearTimeout(closeTimer.current), []);

  React.useEffect(() => {
    // Registered once: a listener added after opening would miss a quick key press.
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setInfoIndex(null); };
    const closeOutside = (event: PointerEvent) => {
      if (!carouselRef.current?.contains(event.target as Node)) setInfoIndex(null);
    };
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, []);

  // The shortest way around the ring: negative on the left, positive on the right.
  const distanceTo = (index: number) => {
    const half = Math.floor(items.length / 2);
    return ((index - activeIndex + half + items.length) % items.length) - half;
  };

  return (
    <div
      ref={carouselRef}
      className="about-tech-carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label={title}
      data-rotating={isRotating ? "true" : "false"}
      onPointerEnter={event => { if (event.pointerType === "mouse") setIsHovered(true); }}
      onPointerLeave={() => setIsHovered(false)}
      onFocus={event => setHasFocus((event.target as HTMLElement).matches(":focus-visible"))}
      onBlur={() => setHasFocus(false)}
    >
      <ul
        className="about-tech-carousel__track"
        role="list"
        onPointerDown={event => { swipeStart.current = event.clientX; }}
        onPointerUp={event => {
          const distance = swipeStart.current === null ? 0 : event.clientX - swipeStart.current;
          swipeStart.current = null;
          if (Math.abs(distance) > 30) {
            move(distance < 0 ? 1 : -1);
          } else if (event.pointerType !== "mouse") {
            // Without a mouse, a tap opens and closes the tooltip.
            const index = Number((event.target as HTMLElement).closest("li")?.dataset.index ?? -1);
            if (index >= 0 && index !== infoIndex) showInfo(index); else setInfoIndex(null);
          }
        }}
        onPointerCancel={() => { swipeStart.current = null; }}
      >
        {items.map((item, index) => {
          const distance = distanceTo(index);
          const steps = Math.abs(distance);
          return (
            <li
              key={item}
              data-index={index}
              tabIndex={steps === 0 ? 0 : undefined}
              aria-describedby={infoIndex === index ? "technology-info" : undefined}
              onPointerEnter={event => { if (event.pointerType === "mouse") showInfo(index); }}
              onPointerLeave={event => { if (event.pointerType === "mouse") hideInfoSoon(index); }}
              onFocus={event => { if (event.currentTarget.matches(":focus-visible")) showInfo(index); }}
              onBlur={() => hideInfoSoon(index)}
              className={`about-tech-carousel__item${steps === 0 ? " is-active" : ""}${steps > visibleNeighbours ? " is-far" : ""}`}
              style={{ "--distance": distance, "--steps": Math.min(steps, visibleNeighbours) } as React.CSSProperties}
            >
              <TechnologyIcon label={item} fallback={Database} className="about-tech-carousel__icon" />
              <strong>{item}</strong>
            </li>
          );
        })}
      </ul>
      {infoIndex !== null ? (
        <div
          key={infoIndex}
          id="technology-info"
          role="tooltip"
          className="about-tech-tooltip"
          style={{ "--distance": distanceTo(infoIndex) } as React.CSSProperties}
          onPointerEnter={() => showInfo(infoIndex)}
          onPointerLeave={event => { if (event.pointerType === "mouse") hideInfoSoon(infoIndex); }}
        >
          <p><strong>{items[infoIndex]}</strong>{technologyInfo[items[infoIndex]][language]}</p>
        </div>
      ) : null}
      <div className="about-tech-carousel__controls">
        <button type="button" onClick={() => move(-1)} aria-label={labels.previous}>
          <ArrowLeft aria-hidden="true" />
        </button>
        {!reducedMotion ? (
          <button type="button" onClick={() => setIsPaused(value => !value)} aria-label={isPaused ? labels.resume : labels.pause}>
            {isPaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          </button>
        ) : null}
        <button type="button" onClick={() => move(1)} aria-label={labels.next}>
          <ArrowRight aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default function AboutPage({ t, language }: { t: Translate; language: Language }) {
  const aboutContent = ({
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
        { name: "Wohnungssuche", href: "/projekte/wohnungssuche-bodensee", text: "Vergleicht Wohnungen mit den eigenen Wünschen und zeigt die passendsten zuerst. Merkliste und Suchprofile bleiben im Konto gespeichert." },
        { name: "Terminkalender", href: "/projekte/sprachdienstleistungen", text: "Besucher sehen freie Zeiten und fragen einen Termin an. Bestätigt wird er danach per E-Mail." },
        { name: "DeutschLive", href: "/deutschlive/", text: "Deutsch lernen mit Dialogen, Übungen und Quiz. Der Lernfortschritt bleibt im Konto gespeichert." },
      ],
      workflowTitle: "Arbeitsweise",
      workflow: "Ich spreche Dinge direkt und verständlich ab. Eine einfache Lösung, die zuverlässig läuft, ist mir lieber als viele Funktionen, die niemand braucht.",
      techStack: ["Python", "Django", "React", "JavaScript", "Node.js", "Express.js", "MongoDB", "PostgreSQL", "HTML", "CSS", "Bootstrap", "Tailwind CSS"],
      valuesTitle: "Werte und Vorteile",
      values: ["persönliche und direkte Kommunikation", "realistische Einschätzung von Aufwand und Möglichkeiten", "verständliche Absprachen", "wartbare technische Lösungen", "responsive Webentwicklung", "individuelle Web- und Softwarelösungen", "deutschlandweite Zusammenarbeit"],
      hobbyTitle: "Hobby",
      hobbyEyebrow: "Privat",
      hobbyVideoTitle: "Mein alter Freund",
      hobbyVideoText: "Ein persönlicher Einblick abseits der Projektarbeit.",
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
        { name: "Поиск жилья", href: "/projekte/wohnungssuche-bodensee", text: "Сравнивает квартиры с личными пожеланиями и показывает самые подходящие первыми. Избранное и профили поиска сохраняются в аккаунте." },
        { name: "Календарь записи", href: "/projekte/sprachdienstleistungen", text: "Посетители видят свободное время и отправляют запрос на встречу. Подтверждение приходит по электронной почте." },
        { name: "DeutschLive", href: "/deutschlive/", text: "Изучение немецкого с диалогами, упражнениями и тестами. Прогресс сохраняется в аккаунте." },
      ],
      workflowTitle: "Формат работы",
      workflow: "В центре работы — понятные договорённости, поддерживаемые решения и прямое общение без лишних технических терминов.",
      techStack: ["Python", "Django", "React", "JavaScript", "Node.js", "Express.js", "MongoDB", "PostgreSQL", "HTML", "CSS", "Bootstrap", "Tailwind CSS"],
      valuesTitle: "Ценности и преимущества",
      values: ["прямая коммуникация", "реалистичная оценка", "поддерживаемая реализация", "адаптация под устройства", "онлайн-сотрудничество по Германии", "немецкий/русский/украинский для сайтов и software-текстов"],
      hobbyTitle: "Хобби",
      hobbyEyebrow: "Личное",
      hobbyVideoTitle: "Мой старый друг",
      hobbyVideoText: "Небольшой личный фрагмент вне проектной работы.",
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
        { name: "Пошук житла", href: "/projekte/wohnungssuche-bodensee", text: "Порівнює квартири з власними побажаннями й показує найвідповідніші першими. Обране та профілі пошуку зберігаються в обліковому записі." },
        { name: "Календар запису", href: "/projekte/sprachdienstleistungen", text: "Відвідувачі бачать вільний час і надсилають запит на зустріч. Підтвердження надходить електронною поштою." },
        { name: "DeutschLive", href: "/deutschlive/", text: "Вивчення німецької з діалогами, вправами й тестами. Прогрес зберігається в обліковому записі." },
      ],
      workflowTitle: "Як я працюю",
      workflow: "Зрозумілі домовленості, пряме спілкування та підтримувані технічні рішення допомагають розв'язувати конкретні завдання.",
      techStack: ["Python", "Django", "React", "JavaScript", "Node.js", "Express.js", "MongoDB", "PostgreSQL", "HTML", "CSS", "Bootstrap", "Tailwind CSS"],
      valuesTitle: "Принципи роботи",
      values: ["пряме спілкування", "реалістична оцінка обсягу роботи", "зрозумілі домовленості", "підтримуваний код", "адаптивна веброзробка", "онлайн-співпраця в Німеччині"],
      hobbyTitle: "Хобі",
      hobbyEyebrow: "Особисте",
      hobbyVideoTitle: "Мій старий друг",
      hobbyVideoText: "Невеликий особистий погляд поза роботою над проєктами.",
      techHint: "Наведіть курсор на значок або торкніться його, щоб дізнатися більше.",
      nextTitle: "Проєкти та контакт",
      projectsCta: "Переглянути проєкти",
      contactCta: "Зв’язатися зі мною",
    },
  } satisfies Record<Language, AboutContent> as Record<Language, AboutContent>)[language];
  const renderParagraphs = (content: string | string[] | undefined) => (
    Array.isArray(content)
      ? content.map((paragraph) => <p key={paragraph}>{paragraph}</p>)
      : <p>{content}</p>
  );
  const techStack = [...new Set([
    ...(aboutContent.techStack || t<Array<{ label: string }>>("home.tech.stack").map((item) => item.label)),
  ])];
  const profilePanel = (
    <aside className="about-profile-panel" aria-label={t("nav.about")}>
      <div className="about-photo-card">
        <div className="about-photo-card__placeholder">
          <div className="about-hero-copy">
            <h1>{t("home.about.title")}</h1>
            {Array.isArray(aboutContent.intro)
              ? aboutContent.intro.map((paragraph) => <p key={paragraph}>{paragraph}</p>)
              : <p>{aboutContent.intro}</p>}
          </div>
        </div>
        <picture className="about-photo-card__picture">
          <source
            type="image/webp"
            srcSet={aboutPortraitSrcSet}
            sizes="(min-width: 48rem) 22rem, 66vw"
          />
          <img
            src={aboutPortraitUrl}
            alt="Eugen"
            width="360"
            height="480"
            loading="eager"
            decoding="async"
            onError={(event) => {
              if (event.currentTarget.dataset.fallbackApplied === "true") return;
              event.currentTarget.dataset.fallbackApplied = "true";
              event.currentTarget.src = aboutPortraitFallbackUrl;
            }}
          />
        </picture>
        <div className="about-profile-panel__facts">
          {Object.entries(aboutContent.facts).map(([name, label]) => (
            <span key={name}><AboutFactIcon name={name} />{label}</span>
          ))}
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <section className="about-hero-grid text-base leading-8 text-stone-700 sm:text-lg">
        {profilePanel}
      </section>

      <section className="about-page-content mx-auto max-w-7xl px-3 pb-12 text-base leading-8 text-stone-700 sm:px-8 sm:text-lg lg:px-10">
        <div className="about-content-stack">
          <section className="about-section">
            <h2>{aboutContent.backgroundTitle}</h2>
            {renderParagraphs(aboutContent.background)}
          </section>
          <section className="about-section">
            <h2>{aboutContent.examplesTitle}</h2>
            <ul className="about-examples" role="list">
              {aboutContent.examples.map(example => (
                <li key={example.name}>
                  <a href={example.href}>{example.name}<ArrowRight aria-hidden="true" /></a>
                  <p>{example.text}</p>
                </li>
              ))}
            </ul>
          </section>
          <section className="about-section">
            <h2>{aboutContent.workflowTitle}</h2>
            {renderParagraphs(aboutContent.workflow)}
          </section>
          {aboutContent.languageServicesTitle ? (
            <section className="about-section">
              <h2>{aboutContent.languageServicesTitle}</h2>
              {renderParagraphs(aboutContent.languageServices)}
              {aboutContent.languageServiceItems ? (
                <ul className="about-language-service-list">
                  {aboutContent.languageServiceItems.map((item) => (
                    <li key={item}><CheckCircle2 className="h-5 w-5" aria-hidden="true" />{item}</li>
                  ))}
                </ul>
              ) : null}
              {aboutContent.languageServiceNote ? (
                <p className="about-language-service-note"><strong>{aboutContent.languageServiceNote}</strong></p>
              ) : null}
            </section>
          ) : null}
          <section className="about-section about-section--tech">
            <h2>{t("home.tech.stackAria")}</h2>
            <p>{aboutContent.techHint}</p>
            <TechnologyCarousel items={techStack} language={language} title={t("home.tech.stackAria")} />
          </section>
          <section className="about-section">
            <h2>{aboutContent.nextTitle}</h2>
            <div className="about-actions">
              <a className="about-action about-action--main" href="/projekte">{aboutContent.projectsCta}</a>
              <a className="about-action" href="/kontakt">{aboutContent.contactCta}</a>
            </div>
          </section>
        </div>
      </section>
    </>
  );
}
