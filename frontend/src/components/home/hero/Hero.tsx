import React from "react";
import type { AnchorNavigate, Navigate, Translate } from "../../../types.ts";
import { ArrowDown, ArrowRight } from "lucide-react";
import { isPlainLinkClick } from "../../shared/cardActivation.ts";
import { headlineSegments as splitHeadline } from "./headlineSegments.ts";
import { HERO_PROJECT_COLUMNS, heroProjectPreview } from "./heroProjects.ts";

function AnimatedHeadline({ text }: { text: string }) {
  const headlineSegments = React.useMemo(() => splitHeadline(text), [text]);

  return (
    <>
      {headlineSegments.map((segment, index) => (
        <span
          key={`${segment}-${index}`}
          className={`hero-stage__headline-segment hero-stage__headline-segment--${index + 1}`}
        >
          {segment.split(/(i)/).map((part, partIndex) => part === "i"
            // Jedes „i“ bekommt eine eigene Hülle: In der Weihnachtszeit hängt snow.css dort eine Kugel über den Punkt.
            ? <span key={partIndex} className="hero-stage__headline-i">i</span>
            : part)}
          {index < headlineSegments.length - 1 ? " " : ""}
        </span>
      ))}
    </>
  );
}

function AnimatedTagline({ text, isActive }: { text: string; isActive: boolean }) {
  return (
    <p
      className={`hero-stage__tagline${isActive ? " hero-stage__tagline--visible" : ""}`}
    >
      {text}
    </p>
  );
}

// Browserfenster mit echten Projekt-Screenshots ziehen langsam hinter dem Text vorbei.
// Reines CSS hält die Bewegung vom Hauptthread fern und braucht keinen zusätzlichen Download;
// die doppelte Liste lässt jede Spalte ohne sichtbare Naht durchlaufen.
function ProjectDrift() {
  return (
    <div className="hero-stage__projects" aria-hidden="true">
      {HERO_PROJECT_COLUMNS.map((column, columnIndex) => (
        <div key={columnIndex} className={`hero-stage__project-column hero-stage__project-column--${columnIndex + 1}`}>
          <div className="hero-stage__project-track">
            {[...column, ...column].map((slug, index) => (
              <div key={`${slug}-${index}`} className="hero-stage__project-card">
                <span className="hero-stage__project-bar" />
                <img
                  src={heroProjectPreview(slug)}
                  width={400}
                  height={278}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Hero({ t, onAnchorNavigate, onRouteNavigate }: {
  t: Translate;
  onAnchorNavigate?: AnchorNavigate;
  onRouteNavigate?: Navigate;
}) {
  const headlineText = t("home.hero.headline");
  const taglineText = t("home.hero.tagline");

  function navigateToRoute(event: React.MouseEvent<HTMLAnchorElement>, href: string) {
    if (!onRouteNavigate || !isPlainLinkClick(event)) return;
    event.preventDefault();
    onRouteNavigate(href);
  }

  return (
    <section className="hero-stage hero-stage--portfolio">
      <ProjectDrift />
      <div className="hero-stage__shade" aria-hidden="true" />
      <div className="hero-stage__mesh" aria-hidden="true" />
      <div className="hero-stage__content">
        <div className="hero-stage__copy">
          <div className="hero-stage__text">
            <h1 className="hero-stage__headline hero-stage__headline--brand">
              <AnimatedHeadline text={headlineText} />
            </h1>
            <AnimatedTagline text={taglineText} isActive />
          </div>
          <div className="hero-stage__actions">
            <a
              className="hero-stage__action hero-stage__action--primary"
              href="/projekte"
              onClick={(event) => navigateToRoute(event, "/projekte")}
            >
              <span>{t("home.hero.projectsCta")}</span>
              <ArrowRight aria-hidden="true" />
            </a>
            <a
              className="hero-stage__action hero-stage__action--secondary"
              href="/kontakt"
              onClick={(event) => navigateToRoute(event, "/kontakt")}
            >
              {t("home.hero.contactCta")}
            </a>
          </div>
          <a
            className="hero-stage__next"
            href="#kompetenzen"
            aria-label={t("home.hero.nextAria")}
            onClick={(event) => {
              if (isPlainLinkClick(event)) onAnchorNavigate?.(event, "#kompetenzen");
            }}
          >
            <span>{t("home.hero.next")}</span>
            <ArrowDown className="hero-stage__next-icon" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
