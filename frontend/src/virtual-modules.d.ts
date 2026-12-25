// Seitenübersetzungen, die die Vite-Plugins in src/lib beim Build erzeugen.
declare module "virtual:projects-i18n/*" {
  const translations: Record<string, unknown>;
  export default translations;
}
declare module "virtual:about-i18n/*" {
  const translations: Record<string, unknown>;
  export default translations;
}
