// Real project screenshots drift behind the hero headline. Each column loops
// its own list, so neighbours rarely show the same project side by side.
export const HERO_PROJECT_COLUMNS = [
  ["sprachdienstleistungen", "enbt-botanic", "online-shop", "trainer-max", "wohnungssuche-bodensee"],
  ["vertragsgenerator", "trainer-max", "wohnungssuche-bodensee", "sprachdienstleistungen", "enbt-botanic"],
  ["online-shop", "enbt-botanic", "vertragsgenerator", "wohnungssuche-bodensee", "trainer-max"],
  ["wohnungssuche-bodensee", "sprachdienstleistungen", "trainer-max", "vertragsgenerator", "online-shop"],
] as const;

export function heroProjectPreview(slug: string) {
  return `/static/images/portfolio-previews/${slug}-desktop-480.webp`;
}
