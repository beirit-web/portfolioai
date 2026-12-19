// Route translations that the Vite plugins in src/lib generate at build time.
declare module "virtual:projects-i18n/*" {
  const translations: Record<string, unknown>;
  export default translations;
}
declare module "virtual:about-i18n/*" {
  const translations: Record<string, unknown>;
  export default translations;
}
