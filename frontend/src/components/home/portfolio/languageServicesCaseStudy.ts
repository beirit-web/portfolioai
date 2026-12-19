import type { Language, ProjectItem } from "../../../types.ts";
import { portfolioSlugFor } from "./portfolioPresentation.ts";

export function languageServicesCaseStudy(item: ProjectItem, language: Language): ProjectItem {
  if (portfolioSlugFor(item) !== "sprachdienstleistungen") return item;
  return {
    ...item,
    status: { de: "Portfolio-Fallstudie", ru: "Портфолио-кейс", uk: "Кейс портфоліо" }[language] || "Portfolio-Fallstudie",
    href: "/deutschlive/",
    liveUrl: "",
    localHref: "",
    showPrimaryAction: false,
    showContactCta: false,
  };
}
