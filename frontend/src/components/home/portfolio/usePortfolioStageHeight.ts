import { useEffect, useRef, type RefObject } from "react";

const STAGE_CLEARANCE = 56;
const PHONE_STAGE_CLEARANCE = 8;
// Derselbe Umbruchpunkt wie die Einzelkarten-Bühne in HomePage.css.
const PHONE_QUERY = "(max-width: 47.99rem)";

export function usePortfolioStageHeight(
  trackRef: RefObject<HTMLElement>, items: readonly unknown[], activeIndex: number,
) {
  const activeIndexRef = useRef(activeIndex);
  const updateHeightRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || !items.length) return undefined;
    const slides = Array.from(track.children) as HTMLElement[];
    let resizeObserver: ResizeObserver | undefined;
    let intersectionObserver: IntersectionObserver | undefined;
    let observing = false;
    let disposed = false;
    const updateHeight = () => {
      if (disposed) return;
      // Handys zeigen eine Karte, daher folgen die Schaltflächen direkt darunter statt unter der höchsten.
      const activeSlide = window.matchMedia(PHONE_QUERY).matches ? slides[activeIndexRef.current] : undefined;
      const height = activeSlide
        ? activeSlide.offsetHeight + PHONE_STAGE_CLEARANCE
        : Math.max(...slides.map((slide) => slide.offsetHeight)) + STAGE_CLEARANCE;
      track.style.setProperty("--portfolio-stage-height", `${height}px`);
    };
    const startObserving = () => {
      if (observing || disposed) return;
      observing = true;
      intersectionObserver?.disconnect();
      resizeObserver = new ResizeObserver(updateHeight);
      slides.forEach((slide) => resizeObserver!.observe(slide));
      updateHeightRef.current = updateHeight;
      updateHeight();
    };
    const section = track.closest(".portfolio-section");
    if (section && typeof IntersectionObserver === "function") {
      intersectionObserver = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) startObserving();
      }, { rootMargin: "300px" });
      intersectionObserver.observe(section);
    } else {
      startObserving();
    }
    return () => {
      disposed = true;
      updateHeightRef.current = null;
      intersectionObserver?.disconnect();
      resizeObserver?.disconnect();
    };
  }, [items, trackRef]);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
    updateHeightRef.current?.();
  }, [activeIndex]);
}
