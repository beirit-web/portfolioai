/** The local logo: upload, size and position. */
import type { Logo } from "./types.ts";
import { elements } from "./dom.ts";
import { STORAGE_PREFIX, setStorageBadge } from "./storage.ts";
import { documentScale } from "./zoom.ts";
import { documentCache, renderDocument } from "./preview.ts";

const LOGO_STORAGE_KEY = `${STORAGE_PREFIX}logo`;
const MAX_LOGO_SIZE = 1.5 * 1024 * 1024;
export let logoData: Logo | null = null;
let logoDrag: { pointerId: number; startX: number; startY: number; logoX: number; logoY: number } | null = null;

function normalizeLogoData(data: Partial<Logo> | null): Logo | null {
  if (!data?.src) return null;
  return {
    name: data.name || "Logo",
    src: data.src,
    size: Number.isFinite(Number(data.size)) ? Number(data.size) : 150,
    x: Number.isFinite(Number(data.x)) ? Number(data.x) : 0,
    y: Number.isFinite(Number(data.y)) ? Number(data.y) : 0,
  };
}

export function readLogo() {
  try {
    return JSON.parse(localStorage.getItem(LOGO_STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}

function saveLogo(data: Logo | null) {
  try {
    if (data) {
      localStorage.setItem(LOGO_STORAGE_KEY, JSON.stringify(normalizeLogoData(data)));
      setStorageBadge("Logo gespeichert", "saved");
    } else {
      localStorage.removeItem(LOGO_STORAGE_KEY);
      setStorageBadge("Logo entfernt", "warning");
    }
  } catch {
    setStorageBadge("Logo zu groß", "warning");
  }
}

export function setLogoState(data: Partial<Logo> | null) {
  logoData = normalizeLogoData(data);
  elements.logoName.textContent = data?.name || "Kein Logo ausgewählt";
  elements.logoThumbnail.hidden = !logoData;
  if (logoData) elements.logoThumbnail.src = logoData.src;
  else elements.logoThumbnail.removeAttribute("src");
  elements.clearLogoButton.hidden = !logoData;
  elements.logoTools.hidden = !logoData;
  if (logoData) elements.logoSizeInput.value = String(logoData.size);
  // Branding is local and does not change the server-generated contract text.
  if (documentCache) renderDocument(documentCache.text);
}

function clampLogoPosition(x: number, y: number) {
  return {
    x: Math.max(-24, Math.min(320, Math.round(x))),
    y: Math.max(-20, Math.min(44, Math.round(y))),
  };
}

export function updateLogoLayout() {
  const image = elements.preview.querySelector<HTMLElement>(".preview-brand img");
  if (!image || !logoData) return;
  image.style.width = `${logoData.size}px`;
  image.style.transform = `translate(${logoData.x}px, ${logoData.y}px)`;
}

function persistLogoLayout() {
  if (!logoData) return;
  saveLogo(logoData);
  updateLogoLayout();
}

export function beginLogoDrag(event: PointerEvent) {
  if (!logoData) return;
  event.preventDefault();
  (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
  logoDrag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    logoX: logoData.x,
    logoY: logoData.y,
  };
}

export function moveLogoDrag(event: PointerEvent) {
  if (!logoDrag || logoDrag.pointerId !== event.pointerId || !logoData) return;
  const next = clampLogoPosition(
    logoDrag.logoX + (event.clientX - logoDrag.startX) / documentScale,
    logoDrag.logoY + (event.clientY - logoDrag.startY) / documentScale
  );
  logoData.x = next.x;
  logoData.y = next.y;
  updateLogoLayout();
}

export function endLogoDrag(event: PointerEvent) {
  if (!logoDrag || logoDrag.pointerId !== event.pointerId) return;
  logoDrag = null;
  persistLogoLayout();
}

export function handleLogoUpload() {
  const file = elements.logoInput.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    elements.logoName.textContent = "Bitte eine Bilddatei auswählen.";
    elements.logoInput.value = "";
    return;
  }
  if (file.size > MAX_LOGO_SIZE) {
    elements.logoName.textContent = "Bild ist zu groß. Maximal 1,5 MB.";
    elements.logoInput.value = "";
    return;
  }

  const reader = new FileReader();
  reader.addEventListener("load", () => {
    const data = { name: file.name, src: reader.result as string, size: 150, x: 0, y: 0 };
    setLogoState(data);
    saveLogo(data);
  });
  reader.addEventListener("error", () => {
    elements.logoName.textContent = "Bild konnte nicht gelesen werden.";
  });
  reader.readAsDataURL(file);
}

export function clearLogo() {
  elements.logoInput.value = "";
  setLogoState(null);
  saveLogo(null);
}

export function resizeLogo() {
  if (!logoData) return;
  logoData.size = Number(elements.logoSizeInput.value);
  updateLogoLayout();
  saveLogo(logoData);
}

export function resetLogoPosition() {
  if (!logoData) return;
  logoData.x = 0;
  logoData.y = 0;
  persistLogoLayout();
}
