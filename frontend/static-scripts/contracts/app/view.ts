/** Menus, messages, tabs and the steps of the form. */
import { elements, icon } from "./dom.ts";
import { getTemplate, getGroups } from "./form-data.ts";
import { scheduleDocumentZoom } from "./zoom.ts";
import { closeTemplatePicker } from "./template-picker.ts";

let toastTimer = 0;
export let selectedSection = "parties";

export function closeMenus() {
  document.querySelectorAll<HTMLDetailsElement>(".toolbar-menu[open]").forEach((menu) => { menu.open = false; });
  closeTemplatePicker();
}

export function showToast(text: string) {
  clearTimeout(toastTimer);
  elements.actionToast.textContent = text;
  elements.actionToast.hidden = false;
  toastTimer = setTimeout(() => { elements.actionToast.hidden = true; }, 2600);
}

export function setView(view: string) {
  closeMenus();
  document.body.dataset.view = view;
  document.querySelectorAll<HTMLElement>(".view-tabs [role=tab]").forEach((tab) => {
    const active = tab.dataset.view === view;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  if (!matchMedia("(min-width: 1024px)").matches) scrollTo(0, 0);
  scheduleDocumentZoom();
}

export function selectSection(key: string, scroll = false) {
  const groups = getGroups();
  const index = groups.findIndex(([groupKey]) => groupKey === key);
  if (index < 0) return;
  selectedSection = key;
  elements.form.querySelectorAll<HTMLElement>(".field-group").forEach((group) => { group.hidden = group.dataset.group !== key; });
  elements.stepList.querySelectorAll("li").forEach((step) => {
    const active = step.dataset.group === key;
    step.classList.toggle("is-active", active);
    const button = step.querySelector("button");
    if (active) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  });
  elements.formTitle.textContent = groups[index][1];
  elements.sectionCount.textContent = `${index + 1} von ${groups.length}`;
  elements.navStepCount.textContent = `${index + 1} / ${groups.length}`;
  elements.previousSectionButton.disabled = index === 0;
  const last = index === groups.length - 1;
  elements.nextSectionButton.dataset.last = String(last);
  elements.nextSectionButton.querySelector("span").textContent = last ? "Dokument prüfen" : "Weiter";
  elements.nextSectionButton.querySelector("svg").replaceWith(icon(last ? "eye" : "chevron-right"));
  if (scroll) {
    elements.formPane.scrollTop = 0;
    if (!matchMedia("(min-width: 1024px)").matches) {
      scrollTo(0, 0);
      elements.stepList.querySelector("[aria-current=step]").scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }
}

export function renderStepList() {
  const steps = getGroups().map(([groupKey, groupLabel], index) => {
    const item = document.createElement("li");
    item.dataset.group = groupKey;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "step-button";
    button.addEventListener("click", () => { setView("form"); selectSection(groupKey, true); });
    const number = document.createElement("span");
    number.className = "step-number";
    const digit = document.createElement("span");
    digit.textContent = String(index + 1).padStart(2, "0");
    number.append(digit, icon("check"));
    const copy = document.createElement("span");
    copy.className = "step-copy";
    const title = document.createElement("strong");
    title.textContent = groupLabel;
    const detail = document.createElement("small");
    detail.textContent = `${getTemplate().fields.filter(([key, , name]) => key === groupKey && !getTemplate().conditions?.[name]).length} Angaben`;
    copy.append(title, detail);
    button.append(number, copy);
    item.append(button);
    return item;
  });
  elements.stepList.replaceChildren(...steps);
}
