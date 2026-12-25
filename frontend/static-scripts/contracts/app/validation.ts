/** Missing and invalid answers, progress and hints. */
import { elements, icon, setText, setAttribute, setClass } from "./dom.ts";
import { documentKey, getFieldMeta } from "./form-data.ts";
import { selectedSection, closeMenus, setView, selectSection } from "./view.ts";
import { validationFields } from "./form.ts";
import { documentCache } from "./preview.ts";

export let firstMissingField: ContractField | null = null;
let displayedMissingFields: ContractField[] = [];
let feedbackComplete: boolean | null = null;
// Empty fields show "Pflichtfeld" only after someone has worked on them.
export const touchedFields = new Set<string>();

export function validateFields(serverErrors: Record<string, string[]> = documentCache?.key === documentKey() ? documentCache.errors : {}) {
  const missingFields: ContractField[] = [];
  const groupValidity = new Map();
  let requiredCount = 0;
  let validRequired = 0;
  const hints = documentCache?.key === documentKey() ? documentCache.hints || {} : {};

  validationFields.forEach(({ field, error, group }) => {
    if (field.closest<HTMLElement>(".field").hidden) return;
    const messages = serverErrors[field.name];
    const filled = Boolean(field.value.trim());
    const isValid = !messages && ((!field.required && !filled) || (filled && field.validity.valid));
    // An empty field can only be missing; the server reports that too, so stay quiet until touched.
    const quiet = !isValid && !filled && !touchedFields.has(field.name);
    setAttribute(field, "aria-invalid", String(!isValid && !quiet));
    const showHint = Boolean(hints[field.name]) && (isValid || quiet);
    if (error) setClass(error, "is-hint", showHint);
    if (error) setText(error, isValid || quiet ? hints[field.name] || "" : messages?.join(" ") || (filled ? "Ungültige Angabe" : "Pflichtfeld"));
    if (field.required) {
      requiredCount += 1;
      if (isValid) validRequired += 1;
    }
    if (!isValid) missingFields.push(field);
    groupValidity.set(group, (groupValidity.get(group) ?? true) && isValid);
  });

  const completion = requiredCount ? Math.round((validRequired / requiredCount) * 100) : 100;
  const complete = missingFields.length === 0;
  firstMissingField = missingFields[0] || null;
  setText(elements.progress, `${validRequired}/${requiredCount}`);
  setText(elements.statusBadge, complete ? "Bereit zum Export" : "Entwurf unvollständig");
  setClass(elements.statusBadge, "is-complete", complete);
  if (elements.completionBar.style.width !== `${completion}%`) elements.completionBar.style.width = `${completion}%`;
  setAttribute(elements.completionBar.parentElement, "aria-valuenow", String(completion));
  if (feedbackComplete !== complete) {
    document.querySelector(".feedback-icon").replaceChildren(icon(complete ? "circle-check" : "circle-alert"));
    feedbackComplete = complete;
  }
  setClass(document.querySelector(".document-feedback"), "is-incomplete", !complete);
  setText(elements.exportHint, complete && hints.kaution
    ? `Alle Pflichtangaben sind ausgefüllt. Bitte prüfe noch die Kaution. ${hints.kaution}`
    : complete ? "Alle Pflichtangaben sind ausgefüllt. Der Entwurf kann kopiert, heruntergeladen oder gedruckt werden."
    : `${missingFields.length === 1 ? "1 Angabe fehlt oder ist" : `${missingFields.length} Angaben fehlen oder sind`} ungültig. Leere Stellen bleiben im Entwurf sichtbar.`);
  renderMissingList(missingFields);

  elements.stepList.querySelectorAll<HTMLElement>("li[data-group]").forEach(step => {
    const groupKey = step.dataset.group;
    setClass(step, "is-complete", groupValidity.get(groupKey) === true);
    setClass(step, "is-active", groupKey === selectedSection);
  });
}

function renderMissingList(missingFields: ContractField[]) {
  const visibleFields = missingFields.slice(0, 5);
  // Retain focused links while typing; replacing fields on a template switch
  // still rebuilds their handlers because this compares the actual field nodes.
  if (visibleFields.length !== displayedMissingFields.length ||
      visibleFields.some((field, index) => field !== displayedMissingFields[index])) {
    const items = visibleFields.map(field => {
      const meta = getFieldMeta(field.name);
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = meta.groupLabel ? `${meta.groupLabel}: ${meta.label}` : meta.label;
      button.addEventListener("click", () => focusField(field));
      item.append(button);
      return item;
    });
    elements.missingList.replaceChildren(...items);
    displayedMissingFields = visibleFields;
  }
  const hidden = missingFields.length === 0;
  if (elements.missingList.hidden !== hidden) elements.missingList.hidden = hidden;
  if (elements.focusMissingButton.hidden !== hidden) elements.focusMissingButton.hidden = hidden;
}

export function focusField(field: ContractField | null) {
  if (!field) return;
  touchedFields.add(field.name);
  validateFields();
  closeMenus();
  setView("form");
  selectSection(field.closest<HTMLElement>(".field-group").dataset.group, true);
  requestAnimationFrame(() => {
    field.focus({ preventScroll: true });
    field.scrollIntoView({ block: "center", behavior: "instant" });
  });
}
