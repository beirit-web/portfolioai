/** Contract editor: connects the page with the parts in ./app. */
import { config, TEMPLATES, csrfToken } from "./app/config.ts";
import { elements, icon } from "./app/dom.ts";
import { getTemplate, getData, getGroups } from "./app/form-data.ts";
import { STORAGE_PREFIX, storageTimer, readFontSize, cancelPendingSave, saveDraft, saveFontSize, scheduleSave, clearDraft } from "./app/storage.ts";
import { selectedSection, closeMenus, showToast, setView, selectSection } from "./app/view.ts";
import { scheduleDocumentZoom, updateDocumentZoom, changeZoom, applyFontSize } from "./app/zoom.ts";
import { renderTemplateOptions, closeTemplatePicker, fitTemplatePicker, openTemplatePicker, handleTemplateKey } from "./app/template-picker.ts";
import { applyData, selectTemplate, renderForm, fillSample, clearAllLocalData } from "./app/form.ts";
import { firstMissingField, touchedFields, validateFields, focusField } from "./app/validation.ts";
import { readLogo, setLogoState, handleLogoUpload, clearLogo, resizeLogo, resetLogoPosition } from "./app/logo.ts";
import { createDocumentContent } from "./app/document-content.ts";
import { ensureDocumentPreview, updatePreview, currentDocument } from "./app/preview.ts";
import { todayStamp, downloadText, copyText } from "./app/export.ts";

// The scripts of the workspace and the AI assistant use these names directly;
// shared.d.ts holds their types.
Object.assign(window, {
  config,
  TEMPLATES,
  csrfToken,
  elements,
  STORAGE_PREFIX,
  icon,
  closeMenus,
  showToast,
  setView,
  selectSection,
  scheduleDocumentZoom,
  getTemplate,
  getData,
  applyData,
  saveDraft,
  selectTemplate,
  ensureDocumentPreview,
  updatePreview,
  createDocumentContent,
});

elements.templateSelect.addEventListener("change", () => {
  closeTemplatePicker();
  selectTemplate(elements.templateSelect.value, true);
});
elements.templateTrigger.addEventListener("click", () => {
  if (elements.templateListbox.hidden) openTemplatePicker();
  else closeTemplatePicker();
});
elements.templateTrigger.addEventListener("keydown", handleTemplateKey);
addEventListener("resize", fitTemplatePicker);
elements.templateField.addEventListener("focusout", (event) => {
  if (!elements.templateField.contains(event.relatedTarget as Node)) closeTemplatePicker();
});
elements.form.addEventListener("input", (event) => {
  touchedFields.add((event.target as ContractField).name);
  updatePreview({ refreshInputs: false });
  scheduleSave();
});
elements.form.addEventListener("focusin", () => validateFields());
elements.form.addEventListener("focusout", (event) => {
  const name = (event.target as ContractField).name;
  if (!name || touchedFields.has(name)) return;
  touchedFields.add(name);
  validateFields();
});
elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  downloadText();
});
elements.fillSample.addEventListener("click", fillSample);
document.querySelector("#startWithSample").addEventListener("click", fillSample);
document.querySelectorAll("[data-clear-local-data]").forEach(button => button.addEventListener("click", clearAllLocalData));
elements.resetForm.addEventListener("click", () => {
  closeMenus();
  cancelPendingSave();
  elements.form.reset();
  clearDraft();
  updatePreview();
});
elements.logoInput.addEventListener("change", handleLogoUpload);
elements.clearLogoButton.addEventListener("click", clearLogo);
elements.logoSizeInput.addEventListener("input", resizeLogo);
elements.resetLogoPositionButton.addEventListener("click", resetLogoPosition);
elements.fontSizePicker.addEventListener("click", (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>("button[data-size]");
  if (!button) return;
  saveFontSize(button.dataset.size);
  applyFontSize(button.dataset.size);
});
elements.downloadButton.addEventListener("click", downloadText);
elements.printButton.addEventListener("click", async () => {
  closeMenus();
  if (!await currentDocument()) return;
  const previousTitle = document.title;
  const restoreTitle = () => {
    document.title = previousTitle;
  };
  document.title = `${todayStamp()} ${getTemplate().label}`;
  addEventListener("afterprint", restoreTitle, { once: true });
  print();
  setTimeout(restoreTitle, 1200);
});
elements.copyButton.addEventListener("click", copyText);
elements.focusMissingButton.addEventListener("click", () => {
  if (firstMissingField) focusField(firstMissingField);
});
addEventListener("pagehide", () => {
  if (storageTimer) saveDraft();
});

document.querySelectorAll<HTMLElement>(".view-tabs [role=tab]").forEach((tab) => {
  tab.addEventListener("click", () => setView(tab.dataset.view));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const target = event.key === "Home" ? "form" : event.key === "End" ? "document"
      : tab.dataset.view === "form" ? "document" : "form";
    setView(target);
    document.querySelector<HTMLElement>(`.view-tabs [data-view="${target}"]`).focus();
  });
});
elements.previousSectionButton.addEventListener("click", () => {
  const groups = getGroups();
  const index = groups.findIndex(([key]) => key === selectedSection);
  if (index > 0) selectSection(groups[index - 1][0], true);
});
elements.nextSectionButton.addEventListener("click", () => {
  const groups = getGroups();
  const index = groups.findIndex(([key]) => key === selectedSection);
  if (index === groups.length - 1) {
    setView("document");
    if (!matchMedia("(min-width: 1024px)").matches) document.querySelector<HTMLElement>("#documentTab").focus({ preventScroll: true });
  } else selectSection(groups[index + 1][0], true);
});
document.querySelector("#showPreviewButton").addEventListener("click", () => {
  setView("document");
  elements.preview.focus({ preventScroll: true });
});
elements.zoomSelect.addEventListener("change", updateDocumentZoom);
document.querySelector("#zoomOutButton").addEventListener("click", () => changeZoom(-1));
document.querySelector("#zoomInButton").addEventListener("click", () => changeZoom(1));
document.querySelector("#openSettingsButton").addEventListener("click", () => {
  closeMenus();
  elements.settingsDialog.showModal();
  document.body.classList.add("dialog-open");
});
for (const id of ["closeSettingsButton", "doneSettingsButton"]) {
  document.querySelector(`#${id}`).addEventListener("click", () => elements.settingsDialog.close());
}
elements.settingsDialog.addEventListener("close", () => document.body.classList.remove("dialog-open"));
elements.settingsDialog.addEventListener("click", (event) => {
  if (event.target !== elements.settingsDialog) return;
  const bounds = elements.settingsDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) elements.settingsDialog.close();
});
document.addEventListener("click", (event) => {
  if (!elements.templateField.contains(event.target as Node)) closeTemplatePicker();
  document.querySelectorAll<HTMLDetailsElement>(".toolbar-menu[open]").forEach((menu) => {
    if (!menu.contains(event.target as Node)) menu.open = false;
  });
});
document.querySelectorAll<HTMLDetailsElement>(".toolbar-menu").forEach((menu) => {
  menu.addEventListener("toggle", () => {
    if (menu.open) closeTemplatePicker();
    if (menu.open) document.querySelectorAll<HTMLDetailsElement>(".toolbar-menu").forEach((other) => {
      if (other !== menu) other.open = false;
    });
  });
});
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeMenus(); });
const documentObserver = new ResizeObserver(scheduleDocumentZoom);
documentObserver.observe(elements.documentStage);
documentObserver.observe(elements.preview);

document.documentElement.classList.add("contracts-js");
document.body.classList.add("is-enhanced");
renderTemplateOptions();
if (matchMedia("(max-width: 599px)").matches) elements.zoomSelect.value = "read";
elements.templateSelect.value = config.selectedTemplate;
elements.fontSizeSelect.value = readFontSize();
applyFontSize(elements.fontSizeSelect.value);
setLogoState(readLogo());
renderForm({ reuseFields: true });
