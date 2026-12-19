import type { IconComponent } from "../../types.ts";
import { technologyLogoSrc } from "./technologyLogos.ts";

export default function TechnologyIcon({ label, fallback: Fallback, size = 64, className }: {
  label: string;
  fallback?: IconComponent;
  size?: number;
  className?: string;
}) {
  const src = technologyLogoSrc(label);
  if (!src) return Fallback ? <Fallback className={className} aria-hidden="true" /> : null;
  return (
    <img className={className} src={src} alt="" aria-hidden="true" width={size} height={size} loading="lazy" draggable="false" />
  );
}
