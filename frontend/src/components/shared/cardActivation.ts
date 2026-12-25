import type { KeyboardEvent, MouseEvent } from "react";

type LinkEvent = KeyboardEvent<HTMLElement> | MouseEvent<HTMLElement>;

export function isPlainLinkClick(event: MouseEvent<HTMLElement>): boolean {
  return !event.defaultPrevented
    && event.button === 0
    && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function activateCardLink(event: LinkEvent, navigate: () => void) {
  if (event.type === "keydown") {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
      || event.target !== event.currentTarget || (event as KeyboardEvent).key !== "Enter" && (event as KeyboardEvent).key !== " ") return;
  } else if (!isPlainLinkClick(event as MouseEvent<HTMLElement>)) return;
  event.preventDefault();
  navigate();
}
