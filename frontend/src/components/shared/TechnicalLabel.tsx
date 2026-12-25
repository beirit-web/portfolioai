import React from "react";
import type { Language } from "../../types.ts";
import { createPortal } from "react-dom";
import { useMediaQuery } from "../../hooks/useMediaQuery.ts";
import { technicalGlossary } from "./technicalGlossary.ts";

function glossaryEntryFor(term: string, language: Language) {
  const normalizedTerm = String(term || "").trim();
  return (technicalGlossary[language] || technicalGlossary.de)
    .find(({ pattern }) => pattern.test(normalizedTerm));
}

function InfoTooltip({ term, explanation, language = "de" }: { term: string; explanation: string; language?: Language }) {
  const [isOpen, setIsOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const tooltipRef = React.useRef<HTMLSpanElement>(null);
  const tooltipId = React.useId();
  const hasFinePointer = useMediaQuery("(hover: hover) and (pointer: fine)");

  const updatePosition = React.useCallback(() => {
    if (!triggerRef.current || typeof window === "undefined") return;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportPadding = 12;
    const width = Math.min(288, innerWidth - viewportPadding * 2);
    const tooltipHeight = tooltipRef.current?.offsetHeight || 96;
    const centeredLeft = rect.left + rect.width / 2 - width / 2;
    const left = Math.max(viewportPadding, Math.min(centeredLeft, innerWidth - width - viewportPadding));
    const below = rect.bottom + 8;
    const fitsBelow = below + tooltipHeight <= innerHeight - viewportPadding;
    const top = fitsBelow ? below : Math.max(viewportPadding, rect.top - tooltipHeight - 8);
    tooltipRef.current?.style.setProperty("--tooltip-top", `${top}px`);
    tooltipRef.current?.style.setProperty("--tooltip-left", `${left}px`);
    tooltipRef.current?.style.setProperty("--tooltip-width", `${width}px`);
  }, []);

  React.useEffect(() => {
    if (!isOpen) return undefined;
    const frame = requestAnimationFrame(updatePosition);
    return () => cancelAnimationFrame(frame);
  }, [isOpen, updatePosition]);

  React.useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (triggerRef.current?.contains(event.target as Node) || tooltipRef.current?.contains(event.target as Node)) return;
      setIsOpen(false);
    };
    addEventListener("keydown", handleKeyDown);
    addEventListener("resize", updatePosition);
    addEventListener("scroll", updatePosition, true);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      removeEventListener("keydown", handleKeyDown);
      removeEventListener("resize", updatePosition);
      removeEventListener("scroll", updatePosition, true);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isOpen, updatePosition]);

  const accessibleLabel = {
    de: `Erklärung zu "${term}"`, ru: `Объяснение термина "${term}"`, uk: `Пояснення терміна "${term}"`,
  }[language];

  return (
    <span className="info-tooltip">
      <button
        ref={triggerRef}
        type="button"
        className="info-tooltip__trigger"
        aria-label={accessibleLabel}
        aria-expanded={isOpen}
        aria-describedby={isOpen ? tooltipId : undefined}
        onPointerEnter={() => { if (hasFinePointer) setIsOpen(true); }}
        onPointerLeave={() => { if (hasFinePointer) setIsOpen(false); }}
        onFocus={() => { if (hasFinePointer) setIsOpen(true); }}
        onBlur={() => { if (hasFinePointer) setIsOpen(false); }}
        onClick={(event) => {
          if (event.detail === 0 || hasFinePointer) setIsOpen(true);
          else setIsOpen((current) => !current);
        }}
      >
        i
      </button>
      {isOpen && typeof document !== "undefined" ? createPortal(
        <span
          ref={tooltipRef}
          id={tooltipId}
          role="tooltip"
          className="info-tooltip__popover"
        >
          {explanation}
        </span>,
        document.body,
      ) : null}
    </span>
  );
}

export function TechnicalLabel({ children = "", language = "de" }: { children?: string; language?: Language }) {
  const entry = glossaryEntryFor(children, language);
  if (!entry) return children;
  return (
    <>
      {children}
      <InfoTooltip term={children} explanation={entry.text} language={language} />
    </>
  );
}
