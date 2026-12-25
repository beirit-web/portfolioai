/** Drafts and font size in this browser. */
import { TEMPLATES } from "./config.ts";
import { elements, setText } from "./dom.ts";
import { getData } from "./form-data.ts";

export const STORAGE_PREFIX = "beirit-contract-generator:";
const FONT_SIZE_STORAGE_KEY = `${STORAGE_PREFIX}font-size`;
export let storageTimer = 0;

function storageKey() {
  return `${STORAGE_PREFIX}${elements.templateSelect.value || "rent"}`;
}

export function setStorageBadge(text: string, state = "") {
  setText(elements.storageBadge, text);
  if (elements.storageBadge.dataset.state !== state) elements.storageBadge.dataset.state = state;
}

export function readDraft() {
  try {
    return JSON.parse(localStorage.getItem(storageKey()) || "null");
  } catch {
    return null;
  }
}

export function readFontSize() {
  try {
    return localStorage.getItem(FONT_SIZE_STORAGE_KEY) || "normal";
  } catch {
    return "normal";
  }
}

export function cancelPendingSave() {
  clearTimeout(storageTimer);
  storageTimer = 0;
}

export function saveDraft() {
  cancelPendingSave();
  try {
    localStorage.setItem(storageKey(), JSON.stringify(getData()));
    setStorageBadge("Gespeichert", "saved");
  } catch {
    setStorageBadge("Speichern blockiert", "warning");
  }
}

/** Store a draft that still waits for its autosave before another template opens. */
export function flushPendingSave(templateKey: string) {
  if (!storageTimer) return;
  clearTimeout(storageTimer);
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${templateKey}`, JSON.stringify(getData(TEMPLATES[templateKey])));
  } catch {
    setStorageBadge("Speichern blockiert", "warning");
  }
  storageTimer = 0;
}

export function saveFontSize(size: string) {
  try {
    localStorage.setItem(FONT_SIZE_STORAGE_KEY, size);
  } catch {
    setStorageBadge("Schriftgröße nicht gespeichert", "warning");
  }
}

export function scheduleSave() {
  clearTimeout(storageTimer);
  setStorageBadge("Speichert...", "pending");
  storageTimer = setTimeout(saveDraft, 220);
}

export function clearDraft() {
  try {
    localStorage.removeItem(storageKey());
    setStorageBadge("Geleert", "warning");
  } catch {
    setStorageBadge("Speichern blockiert", "warning");
  }
}
