/** Elements of the page and small helpers that avoid needless changes. */
import { config } from "./config.ts";

export const elements = {
  templateSelect: document.querySelector<HTMLSelectElement>("#templateSelect"),
  templateField: document.querySelector<HTMLElement>(".template-field"),
  templateTrigger: document.querySelector<HTMLElement>("#templateTrigger"),
  templateValue: document.querySelector("#templateValue"),
  templateListbox: document.querySelector<HTMLElement>("#templateListbox"),
  form: document.querySelector<HTMLFormElement>("#contractForm"),
  preview: document.querySelector<HTMLElement>("#contractPreview"),
  progress: document.querySelector("#fieldProgress"),
  statusBadge: document.querySelector("#statusBadge"),
  storageBadge: document.querySelector<HTMLElement>("#storageBadge"),
  templateSummary: document.querySelector("#templateSummary"),
  stepList: document.querySelector("#stepList"),
  completionBar: document.querySelector<HTMLElement>("#completionBar"),
  exportHint: document.querySelector("#exportHint"),
  fontSizeSelect: document.querySelector<HTMLSelectElement>("#fontSizeSelect"),
  fontSizePicker: document.querySelector("#fontSizePicker"),
  fontSizeSample: document.querySelector<HTMLElement>("#fontSizeSample"),
  missingList: document.querySelector<HTMLElement>("#missingList"),
  focusMissingButton: document.querySelector<HTMLElement>("#focusMissingButton"),
  logoInput: document.querySelector<HTMLInputElement>("#logoInput"),
  logoName: document.querySelector("#logoName"),
  clearLogoButton: document.querySelector<HTMLElement>("#clearLogoButton"),
  logoTools: document.querySelector<HTMLElement>("#logoTools"),
  logoSizeInput: document.querySelector<HTMLInputElement>("#logoSizeInput"),
  resetLogoPositionButton: document.querySelector("#resetLogoPositionButton"),
  fillSample: document.querySelector("#fillSample"),
  resetForm: document.querySelector("#resetForm"),
  downloadButton: document.querySelector<HTMLButtonElement>("#downloadButton"),
  printButton: document.querySelector<HTMLButtonElement>("#printButton"),
  copyButton: document.querySelector<HTMLButtonElement>("#copyButton"),
  formPane: document.querySelector("#formPane"),
  formTitle: document.querySelector("#form-title"),
  sectionCount: document.querySelector("#sectionCount"),
  navStepCount: document.querySelector("#navStepCount"),
  previousSectionButton: document.querySelector<HTMLButtonElement>("#previousSectionButton"),
  nextSectionButton: document.querySelector<HTMLElement>("#nextSectionButton"),
  documentStage: document.querySelector("#documentStage"),
  pageFrame: document.querySelector<HTMLElement>("#pageFrame"),
  zoomSelect: document.querySelector<HTMLSelectElement>("#zoomSelect"),
  paperFormat: document.querySelector<HTMLElement>(".paper-format"),
  startChoice: document.querySelector<HTMLElement>("#startChoice"),
  zoomOutButton: document.querySelector<HTMLButtonElement>("#zoomOutButton"),
  zoomInButton: document.querySelector<HTMLButtonElement>("#zoomInButton"),
  settingsDialog: document.querySelector<HTMLDialogElement>("#documentSettingsDialog"),
  logoThumbnail: document.querySelector<HTMLImageElement>("#logoThumbnail"),
  actionToast: document.querySelector<HTMLElement>("#actionToast"),
};

const iconUrl = config.iconsUrl;

export function icon(name: string) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `${iconUrl}#${name}`);
  svg.append(use);
  return svg;
}

export function setText(node: Element, text: string) {
  if (node.textContent !== text) node.textContent = text;
}

export function setAttribute(node: HTMLElement, name: string, value: string) {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}

export function setClass(node: Element | null, name: string, active: boolean) {
  if (node && node.classList.contains(name) !== active) node.classList.toggle(name, active);
}
