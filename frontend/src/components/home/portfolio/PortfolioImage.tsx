import type { ImgHTMLAttributes } from "react";
import type { ProjectImage } from "../../../types.ts";

export default function PortfolioImage({
  image,
  title,
  width = 960,
  height = 600,
  ...props
}: { image: ProjectImage; title?: string } & Omit<ImgHTMLAttributes<HTMLImageElement>, "title">) {
  return (
    <img
      srcSet={image.srcSet}
      sizes={image.sizes}
      {...props}
      src={image.src}
      alt={`${title} - ${image.label}`}
      decoding="async"
      width={image.width || width}
      height={image.height || height}
    />
  );
}
