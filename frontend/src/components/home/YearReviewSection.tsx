import type { Translate } from "../../types.ts";

// Jahresrückblick: Stickerbogen von ChatGPT und Claudes Erfahrung aus der Zusammenarbeit.
const imageBase = "/static/images/mein-jahr-2026";

export default function YearReviewSection({ t }: { t: Translate }) {
  return (
    <section className="year-review-section" aria-labelledby="year-review-title">
      <div className="year-review-panel">
        {/* Die Spalte endet vor dem Motto, damit das mitlaufende Bild nicht darüber rutscht. */}
        <div className="year-review-media">
          <figure className="year-review-figure">
            <a className="year-review-image-link" href={`${imageBase}-1024.webp`} aria-label={t("home.yearReview.imageOpen")}>
              <img
                src={`${imageBase}-768.webp`}
                srcSet={`${imageBase}-480.webp 480w, ${imageBase}-768.webp 768w, ${imageBase}-1024.webp 1024w`}
                sizes="(max-width: 63.99rem) min(calc(100vw - 3rem), 26rem), 22rem"
                width={1024}
                height={1536}
                loading="lazy"
                decoding="async"
                alt={t("home.yearReview.imageAlt")}
              />
            </a>
            <figcaption>{t("home.yearReview.imageCaption")}</figcaption>
          </figure>
        </div>
        <div className="year-review-copy">
          <p className="year-review-eyebrow">{t("home.yearReview.eyebrow")}</p>
          <h2 id="year-review-title" className="year-review-title">{t("home.yearReview.title")}</h2>
          <div className="year-review-text">
            {t<string[]>("home.yearReview.paragraphs").map(paragraph => <p key={paragraph}>{paragraph}</p>)}
          </div>
          <p className="year-review-closing">{t("home.yearReview.closing")}</p>
          <blockquote className="year-review-quote">
            <h3>{t("home.yearReview.claudeTitle")}</h3>
            <ul>
              {t<string[]>("home.yearReview.claudePoints").map(point => <li key={point}>{point}</li>)}
            </ul>
            <footer>{t("home.yearReview.signature")}</footer>
          </blockquote>
        </div>
        <figure className="year-review-motto">
          <figcaption>{t("home.yearReview.motto.label")}</figcaption>
          <blockquote>{t("home.yearReview.motto.text")}</blockquote>
          <p>{t("home.yearReview.motto.source")}</p>
        </figure>
      </div>
    </section>
  );
}
