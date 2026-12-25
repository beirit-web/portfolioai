import type { Language, Translate } from "../../types.ts";
import { ArrowRight } from "lucide-react";
import AboutFactIcon from "./AboutFactIcon.tsx";
import TechnologyCarousel from "./TechnologyCarousel.tsx";
import { aboutContents } from "./aboutContent.ts";

const aboutPortraitUrl = "/static/images/eugen-360.webp";
const aboutPortraitSrcSet = [
  "/static/images/eugen-360.webp 360w",
  "/static/images/eugen-540.webp 540w",
].join(", ");
const aboutPortraitFallbackUrl = "/static/images/eugen.png";

const techStack = ["Python", "Django", "React", "JavaScript", "Node.js", "Express.js", "MongoDB", "PostgreSQL", "HTML", "CSS", "Bootstrap", "Tailwind CSS"];

export default function AboutPage({ t, language }: { t: Translate; language: Language }) {
  const aboutContent = aboutContents[language];
  const renderParagraphs = (content: string | string[] | undefined) => (
    Array.isArray(content)
      ? content.map((paragraph) => <p key={paragraph}>{paragraph}</p>)
      : <p>{content}</p>
  );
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
