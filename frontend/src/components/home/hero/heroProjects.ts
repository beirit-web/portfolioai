// Echte Projekt-Screenshots ziehen hinter der Überschrift vorbei. Jede Spalte zeigt alle Projekte
// zweimal, damit sie höher als die Bühne ist; Nachbarspalten beginnen mit verschiedenen Projekten.
export const HERO_PROJECT_COLUMNS = [
  ["sprachdienstleistungen", "enbt-botanic", "vertragsgenerator"],
  ["vertragsgenerator", "sprachdienstleistungen", "enbt-botanic"],
  ["enbt-botanic", "vertragsgenerator", "sprachdienstleistungen"],
  ["sprachdienstleistungen", "enbt-botanic", "vertragsgenerator"],
].map(projects => [...projects, ...projects]);

// Eigene 400-px-Fassung mit Qualität 70: Die Bilder stehen nur abgedunkelt im Hintergrund.
export function heroProjectPreview(slug: string) {
  return `/static/images/portfolio-previews/${slug}-desktop-400.webp`;
}
