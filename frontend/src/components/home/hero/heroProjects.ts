// Echte Projekt-Screenshots ziehen hinter der Überschrift vorbei. Jede Spalte durchläuft
// ihre eigene Liste, damit Nachbarn selten dasselbe Projekt nebeneinander zeigen.
export const HERO_PROJECT_COLUMNS = [
  ["sprachdienstleistungen", "enbt-botanic", "online-shop", "trainer-max", "wohnungssuche-bodensee"],
  ["vertragsgenerator", "trainer-max", "wohnungssuche-bodensee", "sprachdienstleistungen", "enbt-botanic"],
  ["online-shop", "enbt-botanic", "vertragsgenerator", "wohnungssuche-bodensee", "trainer-max"],
  ["wohnungssuche-bodensee", "sprachdienstleistungen", "trainer-max", "vertragsgenerator", "online-shop"],
] as const;

// Eigene 400-px-Fassung mit Qualität 70: Die Bilder stehen nur abgedunkelt im Hintergrund.
export function heroProjectPreview(slug: string) {
  return `/static/images/portfolio-previews/${slug}-desktop-400.webp`;
}
