import type { IconComponent } from "../../types.ts";
import TechnologyIcon from "./TechnologyIcon.tsx";

export default function TechnologyTags({ technologies, className = "", label, iconSize = 18, fallbackIcon }: {
  technologies: string[];
  className?: string;
  label?: string;
  iconSize?: number;
  fallbackIcon?: IconComponent;
}) {
  if (!technologies.length) return null;
  return (
    <div className={`technology-tags ${className}`.trim()} aria-label={label}>
      {technologies.map(technology => (
        <span className="technology-tag" key={technology}>
          <TechnologyIcon label={technology} size={iconSize} fallback={fallbackIcon} />
          {technology}
        </span>
      ))}
    </div>
  );
}
