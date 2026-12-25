/** Loads the preview from the server and shows it. */
import type { ContractPreview } from "./types.ts";
import { config, csrfToken } from "./config.ts";
import { elements, setAttribute } from "./dom.ts";
import { getTemplate, requestBody, documentKey } from "./form-data.ts";
import { scheduleDocumentZoom, applyFontSize } from "./zoom.ts";
import { updateStartChoice, syncConditions } from "./form.ts";
import { validateFields, focusField } from "./validation.ts";
import { logoData, updateLogoLayout, beginLogoDrag, moveLogoDrag, endLogoDrag } from "./logo.ts";
import { createDocumentContent } from "./document-content.ts";

let previewTimer = 0;
let previewVersion = 0;
let previewController: AbortController | null = null;
export let documentCache: ContractPreview | null = null;

export function renderDocument(content: string) {
  elements.preview.replaceChildren(createDocumentContent(content, getTemplate(), documentCache?.documentValues));
  applyFontSize(elements.fontSizeSelect.value);

  if (logoData?.src) {
    const brand = document.createElement("div");
    brand.className = "preview-brand";
    const image = document.createElement("img");
    image.src = logoData.src;
    image.alt = logoData.name ? `Logo: ${logoData.name}` : "Logo";
    image.title = "Logo ziehen, um es zu verschieben";
    image.addEventListener("pointerdown", beginLogoDrag);
    image.addEventListener("pointermove", moveLogoDrag);
    image.addEventListener("pointerup", endLogoDrag);
    image.addEventListener("pointercancel", endLogoDrag);
    brand.append(image);
    const title = elements.preview.querySelector(".document-title");
    (title.closest(".rental-title-row") || title).before(brand);
    updateLogoLayout();
  }

  scheduleDocumentZoom();
}

function setExportPending(pending: boolean) {
  setAttribute(elements.preview, "aria-busy", String(pending));
  [elements.copyButton, elements.downloadButton, elements.printButton].forEach((button) => {
    if (button.disabled !== pending) button.disabled = pending;
  });
}

async function refreshDocument() {
  clearTimeout(previewTimer);
  previewTimer = 0;
  const key = documentKey();
  const version = ++previewVersion;
  previewController?.abort();
  const controller = new AbortController();
  previewController = controller;
  setExportPending(true);
  try {
    const response = await fetch(config.previewUrl, {
      method: "POST", body: requestBody(), credentials: "same-origin",
      headers: { "X-CSRFToken": csrfToken }, signal: controller.signal,
    });
    if (response.status === 429) {
      elements.statusBadge.textContent = "Kurz warten";
      elements.exportHint.textContent = "Zu viele Anfragen in kurzer Zeit. Deine Eingaben bleiben gespeichert; die Vorschau lädt beim nächsten Tippen wieder.";
      setExportPending(false);
      return null;
    }
    if (!response.ok) throw new Error("Die Vorschau konnte nicht geladen werden.");
    const result = await response.json();
    if (version !== previewVersion || key !== documentKey()) return null;
    documentCache = { key, ...result };
    renderDocument(result.text);
    validateFields(result.errors);
    setExportPending(false);
    return documentCache;
  } catch (error: any) {
    if (error.name === "AbortError" || version !== previewVersion) return null;
    elements.statusBadge.textContent = "Vorschau nicht aktuell";
    elements.exportHint.textContent = "Vorschau nicht erreichbar. Eingaben bleiben lokal gespeichert. Bitte erneut exportieren oder ein Feld ändern.";
    setExportPending(false);
    return null;
  } finally {
    if (previewController === controller) previewController = null;
  }
}

export function ensureDocumentPreview() {
  if (document.body.dataset.workspace !== "editor" || documentCache?.key === documentKey() ||
      previewTimer || previewController) return;
  setExportPending(true);
  previewTimer = setTimeout(() => {
    previewTimer = 0;
    if (document.body.dataset.workspace === "editor") refreshDocument();
  }, 180);
}

export function updatePreview({ refreshInputs = true } = {}) {
  // Individual input events already update their own clear button.
  if (refreshInputs) window.ContractInputs?.refresh();
  clearTimeout(previewTimer);
  previewTimer = 0;
  ++previewVersion;
  previewController?.abort();
  previewController = null;
  syncConditions();
  validateFields();
  updateStartChoice();
  setExportPending(documentCache?.key !== documentKey());
  ensureDocumentPreview();
}

export async function currentDocument() {
  clearTimeout(previewTimer);
  previewTimer = 0;
  const result = documentCache?.key === documentKey() ? documentCache : await refreshDocument();
  if (!result) return null;
  if (result.invalidFields.length) {
    elements.exportHint.textContent = "Bitte korrigiere die ungültigen Angaben vor dem Export.";
    focusField(elements.form.elements.namedItem(result.invalidFields[0]) as ContractField);
    return null;
  }
  return result;
}
