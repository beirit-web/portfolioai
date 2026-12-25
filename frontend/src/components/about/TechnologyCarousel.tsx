import React from "react";
import type { Language } from "../../types.ts";
import { ArrowLeft, ArrowRight, Database, Pause, Play } from "lucide-react";
import TechnologyIcon from "../shared/TechnologyIcon.tsx";
import { technologyInfo } from "./technologyInfo.ts";

const carouselLabels: Record<Language, { previous: string; next: string; pause: string; resume: string }> = {
  de: { previous: "Vorherige Technologie", next: "Nächste Technologie", pause: "Automatischen Wechsel pausieren", resume: "Automatischen Wechsel fortsetzen" },
  ru: { previous: "Предыдущая технология", next: "Следующая технология", pause: "Приостановить автоматическую смену", resume: "Возобновить автоматическую смену" },
  uk: { previous: "Попередня технологія", next: "Наступна технологія", pause: "Призупинити автоматичну зміну", resume: "Продовжити автоматичну зміну" },
};

// Weiter entfernte Nachbarn sind verborgen, damit sie unbemerkt die Seite wechseln können.
const visibleNeighbours = 3;

export default function TechnologyCarousel({ items, language, title }: { items: string[]; language: Language; title: string }) {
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
  // Die kurze Verzögerung lässt den Zeiger auf den Hinweis selbst wandern.
  // Nur der eigene Hinweis schließt sich: Ein Tippen auf einen Nachbarn öffnet zuerst den nächsten.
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
      // Mehrere Änderungen können gleichzeitig eintreffen; nur die letzte gilt.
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
    // Einmal registriert: Ein erst nach dem Öffnen angemeldeter Listener würde einen schnellen Tastendruck verpassen.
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

  // Der kürzeste Weg um den Ring: negativ nach links, positiv nach rechts.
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
            // Ohne Maus öffnet und schließt ein Tippen den Hinweis.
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
