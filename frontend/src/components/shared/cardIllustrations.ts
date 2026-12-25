type IllustrationMap = Record<string, string>;
export type IllustrationKind = "service" | "problem" | "feature";

const serviceImages: IllustrationMap = {
  LayoutTemplate: "service-responsive.svg",
  Bug: "service-optimization.svg",
  Workflow: "service-fullstack.svg",
  Globe2: "service-languages.svg",
  MessageSquare: "service-form.svg",
};

const problemImages: IllustrationMap = {
  Cpu: "problem-performance.svg",
  LayoutTemplate: serviceImages.LayoutTemplate,
  PencilLine: "problem-content.svg",
  Image: "problem-display.svg",
  Workflow: "problem-maintenance.svg",
  ShieldCheck: "problem-security.svg",
};

const illustrationImages: Record<IllustrationKind, IllustrationMap> = {
  service: serviceImages,
  problem: problemImages,
  feature: { ...problemImages, ...serviceImages, Settings: problemImages.Workflow },
};

export function illustrationImageSrc(name: string, kind: IllustrationKind = "service"): string | null {
  const filename = illustrationImages[kind]?.[name];
  return filename ? `/static/images/${filename}` : null;
}
