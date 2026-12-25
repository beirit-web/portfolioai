import type { MouseEvent } from "react";
import type { Language, Navigate, ProjectItem, Translate } from "../../types.ts";
import { Code2 } from "lucide-react";
import { publicPageUrl } from "../../lib/homeConfig.ts";
import { isExternalUrl, projectActionHref } from "../../lib/appNavigation.ts";
import { languageServicesCaseStudy } from "../home/portfolio/languageServicesCaseStudy.ts";
import { projectDetailImage, portfolioSlugFor, projectScreenshotImages, projectTechnologyTags } from "../home/portfolio/portfolioPresentation.ts";
import PortfolioImage from "../home/portfolio/PortfolioImage.tsx";
import PortfolioFeatureList from "../home/portfolio/PortfolioFeatureList.tsx";
import TechnologyTags from "../shared/TechnologyTags.tsx";
import { projectModuleActions } from "./projectModuleActions.ts";
import { paragraphList, PortfolioProjectPreview, PortfolioProjectDetails } from "./PortfolioProjectContent.tsx";
import { isPlainLinkClick } from "../shared/cardActivation.ts";

export default function PortfolioProjectPage({ item, t, language, onNavigate }: {
  item: ProjectItem;
  t: Translate;
  language: Language;
  onNavigate: Navigate;
}) {
  item = languageServicesCaseStudy(item, language);
  const previewImage = projectDetailImage(item);
  const projectSlug = portfolioSlugFor(item);
  const isCase = (item.category || "demo") === "case";
  const fallbackActionLabel = t(isCase ? "home.portfolio.caseStudyCta" : "home.portfolio.referenceCta");
  const closingActionLabel = item.contactCta || fallbackActionLabel;
  const contactPath = `/kontakt?project=${encodeURIComponent(item.title!)}${isCase ? "&topic=feature" : ""}`;
  const actionHref = projectActionHref(item) || contactPath;
  const actionLabel = actionHref === contactPath ? (item.cta || fallbackActionLabel) : t("home.portfolio.projectCta");
  const isExternalAction = isExternalUrl(actionHref);
  const screenshots = projectScreenshotImages(item);
  const moduleActions = projectModuleActions(projectSlug, language);
  const handlePrimaryAction = (event: MouseEvent<HTMLAnchorElement>) => {
    if (actionHref !== contactPath || !isPlainLinkClick(event)) {
      return;
    }
    event.preventDefault();
    onNavigate(contactPath);
  };

  return (
    <>
      <section className={`portfolio-project-hero portfolio-project-hero--${projectSlug} mx-auto max-w-7xl px-3 sm:px-8 lg:px-10`}>
        <a
          href="/projekte/"
          className="portfolio-project-back"
          onClick={(event) => {
            if (!isPlainLinkClick(event)) return;
            event.preventDefault();
            onNavigate("/projekte");
          }}
        >
          {t("home.portfolio.backLabel")}
        </a>
        <div className="portfolio-project-hero__grid">
          <div className="portfolio-project-hero__copy">
            <h1>{item.title}</h1>
            <p>{item.text}</p>
            <div className="portfolio-card__meta">
              <span className="portfolio-card__type">{item.type}</span>
              {item.status ? <span className="portfolio-card__status">{item.status}</span> : null}
              {(item.trustSignals || []).map((signal) => (
                <span key={signal} className="portfolio-card__trust portfolio-card__trust--reference">{signal}</span>
              ))}
            </div>
            {item.showPrimaryAction !== false || moduleActions.length || item.githubHref ? (
              <div className="portfolio-project-hero__actions">
                {item.showPrimaryAction !== false ? (
                  <a
                    href={actionHref}
                    className="portfolio-contact-button"
                    target={isExternalAction ? "_blank" : undefined}
                    rel={isExternalAction ? "noopener noreferrer" : undefined}
                    onClick={handlePrimaryAction}
                  >
                    {actionLabel}
                  </a>
                ) : null}
                {moduleActions.map((module) => (
                  <a key={module.id} id={module.id}
                    href={module.publicPage ? publicPageUrl(module.href) : module.href}
                    className="project-overview-card__secondary-button"
                    target={module.external ? "_blank" : undefined}
                    rel={module.external ? "noopener noreferrer" : undefined}>
                    {module.label}
                  </a>
                ))}
                {item.githubHref ? (
                  <a href={item.githubHref} className="project-overview-card__secondary-button" target="_blank" rel="noopener noreferrer">
                    {t("home.portfolio.sourceCodeCta")}
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
          <PortfolioProjectPreview image={previewImage} item={item} />
        </div>
      </section>

      <section id="projektdetails" className="portfolio-project-page mx-auto max-w-7xl scroll-mt-24 px-3 pb-16 sm:px-8 lg:px-10">
        <PortfolioProjectDetails item={item} t={t} />
        {item.technicalDecision ? (
          <section className="portfolio-project-decision" aria-labelledby="technical-decision-title">
            <h2 id="technical-decision-title">{t("home.portfolio.decisionLabel")}</h2>
            {paragraphList(item.technicalDecision).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </section>
        ) : null}
        {screenshots.length ? (
          <section className="portfolio-project-gallery" aria-labelledby="project-gallery-title">
            <h2 id="project-gallery-title">{t("home.portfolio.previewGalleryLabel")}</h2>
            <div className="portfolio-project-gallery__grid">
              {screenshots.map((image) => (
                <figure key={image.src} className={`portfolio-project-gallery__figure${image.label === "Mobile" ? " portfolio-project-gallery__figure--mobile" : ""}`} style={image.label === "Mobile" ? { "--portfolio-preview-ratio": `${image.width || 390} / ${image.height || 844}` } : undefined}>
                  <a href={image.src} target="_blank" rel="noopener noreferrer" aria-label={`${item.title} – ${image.label}`}>
                    <PortfolioImage image={image} title={item.title} loading="lazy" />
                  </a>
                  <figcaption>{image.label}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        ) : null}
        {item.features?.length ? (
          <section className="portfolio-card__features" aria-label={t("home.portfolio.featuresLabel")}>
            <strong className="portfolio-card__features-title">{t("home.portfolio.featuresLabel")}</strong>
            <PortfolioFeatureList items={item.features} />
          </section>
        ) : null}
        <section className="portfolio-card__proof" aria-label={t("home.portfolio.proofLabel")}>
          <strong className="portfolio-card__proof-title">{item.proofLabel || t("home.portfolio.proofLabel")}</strong>
          <TechnologyTags technologies={projectTechnologyTags(item)} iconSize={28} fallbackIcon={Code2} label={t("home.portfolio.proofLabel")} />
        </section>
        {item.note ? <p className="portfolio-project-note">{item.note}</p> : null}
        {item.closingTitle || item.closingText ? (
          <section className="portfolio-project-closing" aria-label={item.closingTitle || closingActionLabel}>
            {item.closingTitle ? <h2>{item.closingTitle}</h2> : null}
            {item.closingText ? <p>{item.closingText}</p> : null}
            {item.showContactCta !== false ? (
              <a
                href={contactPath}
                className="portfolio-contact-button"
                onClick={(event) => {
                  if (!isPlainLinkClick(event)) return;
                  event.preventDefault();
                  onNavigate(contactPath);
                }}
              >
                {closingActionLabel}
              </a>
            ) : null}
          </section>
        ) : null}
      </section>
    </>
  );
}
