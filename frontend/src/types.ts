import type { ComponentType, MouseEvent as ReactMouseEvent } from "react";

export type Language = "de" | "ru" | "uk";

/** Looks up a locale entry; pass a type argument for lists and objects. */
export type Translate = <T = string>(key: string, replacements?: Record<string, unknown>) => T;

/** Opens an internal path; callers have already handled modified clicks. */
export type Navigate = (path: string) => void;
export type AnchorNavigate = (event: ReactMouseEvent<HTMLAnchorElement>, href: string) => void;

/** Lucide icons and the local brand icons share this subset of SVG properties. */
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

/** A project from the locale files or, after normalization, from the API. */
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

/** Field variants that older API versions and the admin export may send. */
export interface ApiProject extends ProjectItem {
  image?: string;
  imageAlt?: string;
  shortDescription?: string;
  description?: string;
  statusLabel?: string;
  githubUrl?: string;
}

export interface PageMeta {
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

/** Configuration that Django writes into the page before the scripts run. */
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
