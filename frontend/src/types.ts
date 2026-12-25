import type { ComponentType, MouseEvent as ReactMouseEvent } from "react";

export type Language = "de" | "ru" | "uk";

/** Schlägt einen Spracheintrag nach; für Listen und Objekte ein Typargument angeben. */
export type Translate = <T = string>(key: string, replacements?: Record<string, unknown>) => T;

/** Öffnet einen internen Pfad; Klicks mit Zusatztasten haben die Aufrufer schon behandelt. */
export type Navigate = (path: string) => void;
export type AnchorNavigate = (event: ReactMouseEvent<HTMLAnchorElement>, href: string) => void;

/** Lucide-Symbole und die eigenen Markensymbole teilen diese Teilmenge der SVG-Eigenschaften. */
export type IconComponent = ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;

export interface ProjectImage {
  src: string;
  label?: string;
  srcSet?: string;
  sizes?: string;
  variant?: string;
  width?: number;
  height?: number;
}

export type ProjectFeature = string | { title?: string; label?: string; text?: string; description?: string };

/** Ein Projekt aus den Sprachdateien oder, nach der Normalisierung, aus der API. */
export interface ProjectItem {
  slug?: string;
  title?: string;
  text?: string;
  overviewText?: string;
  type?: string;
  status?: string;
  category?: string;
  situation?: string | string[];
  implementation?: string | string[];
  implementationFeatures?: string[];
  result?: string | string[];
  technicalDecision?: string | string[];
  href?: string;
  liveUrl?: string;
  localHref?: string;
  githubHref?: string;
  images?: ProjectImage[];
  carouselImage?: ProjectImage;
  technologies?: ProjectFeature[] | string;
  tags?: ProjectFeature[] | string;
  features?: ProjectFeature[];
  trustSignals?: string[];
  published?: boolean;
  featured?: boolean;
  sortOrder?: number;
  orderIndex?: number;
  cta?: string;
  contactCta?: string;
  proofLabel?: string;
  note?: string;
  closingTitle?: string;
  closingText?: string;
  showPrimaryAction?: boolean;
  showContactCta?: boolean;
}

/** Feldvarianten, die ältere API-Versionen und der Admin-Export senden können. */
export interface ApiProject extends ProjectItem {
  image?: string;
  imageAlt?: string;
  shortDescription?: string;
  description?: string;
  statusLabel?: string;
  githubUrl?: string;
}

interface PageMeta {
  title?: string;
  description?: string;
  keywords?: string;
  canonical?: string;
  robots?: string;
  ogType?: string;
}

export interface AppRoute extends PageMeta {
  key?: string;
  title: string;
  description: string;
}

/** Konfiguration, die Django vor den Skripten in die Seite schreibt. */
export interface HomeConfig {
  publicPageBaseUrl?: string;
  contactApiUrl?: string;
  projectsApiUrl?: string;
  privacyUrl?: string;
  logoUrl?: string;
  logoSmallUrl?: string;
  logoLargeUrl?: string;
  useLocalPortfolioLinks?: boolean;
  initialProjects?: ApiProject[];
  pageMeta?: PageMeta;
}
