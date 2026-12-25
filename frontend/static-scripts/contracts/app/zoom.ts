/** Size of the document on the screen and of its text. */
import { elements } from "./dom.ts";

export let documentScale = 1;
let documentZoomFrame = 0;

export function scheduleDocumentZoom() {
  if (documentZoomFrame) return;
  documentZoomFrame = requestAnimationFrame(() => {
    documentZoomFrame = 0;
    updateDocumentZoom();
  });
}

export function updateDocumentZoom() {
  const stage = elements.documentStage;
  const stageWidth = stage.clientWidth;
  const paperHeight = elements.preview.offsetHeight;
  if (!stageWidth || !paperHeight) return;
  const style = getComputedStyle(stage);
  const availableWidth = stageWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  // Reading mode: the document flows at its real text size instead of a shrunken A4 page.
  const reading = elements.zoomSelect.value === "read";
  elements.preview.classList.toggle("is-reading", reading);
  elements.paperFormat.hidden = reading;
  if (reading) {
    documentScale = availableWidth / 794;
    if (elements.preview.style.transform) elements.preview.style.transform = "";
    elements.pageFrame.style.width = "100%";
    elements.pageFrame.style.height = "";
    elements.zoomOutButton.disabled = true;
    elements.zoomInButton.disabled = false;
    return;
  }
  documentScale = elements.zoomSelect.value === "fit" ? Math.min(1.5, availableWidth / 794) : Number(elements.zoomSelect.value);
  const transform = `scale(${documentScale})`;
  const width = `${Math.ceil(794 * documentScale)}px`;
  const height = `${Math.ceil(paperHeight * documentScale)}px`;
  if (elements.preview.style.transform !== transform) elements.preview.style.transform = transform;
  if (elements.pageFrame.style.width !== width) elements.pageFrame.style.width = width;
  if (elements.pageFrame.style.height !== height) elements.pageFrame.style.height = height;
  elements.zoomOutButton.disabled = documentScale <= 0.5;
  elements.zoomInButton.disabled = documentScale >= 1.5;
}

export function changeZoom(direction: number) {
  const levels = [0.5, 0.75, 1, 1.25, 1.5];
  const target = direction > 0 ? levels.find((level) => level > documentScale + 0.01)
    : levels.slice().reverse().find((level) => level < documentScale - 0.01);
  if (target === undefined) return;
  elements.zoomSelect.value = String(target);
  updateDocumentZoom();
}

export function applyFontSize(size: string) {
  if (!["small", "normal", "large"].includes(size)) size = "normal";
  elements.fontSizeSelect.value = size;
  elements.preview.dataset.fontSize = size;
  elements.fontSizeSample.dataset.fontSize = size;
  elements.fontSizePicker.querySelectorAll("button").forEach((button) => {
    const active = button.dataset.size === size;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  scheduleDocumentZoom();
}
