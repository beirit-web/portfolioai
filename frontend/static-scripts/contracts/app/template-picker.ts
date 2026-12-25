/** The list of contract templates with keyboard support. */
import { TEMPLATES } from "./config.ts";
import { elements, icon } from "./dom.ts";
import { getTemplate } from "./form-data.ts";
import { closeMenus } from "./view.ts";
import { selectTemplate } from "./form.ts";

let activeTemplateOption = 0;
let templateSearch = "";
let templateSearchTime = 0;

export function renderTemplateOptions() {
  elements.templateSelect.replaceChildren(
    ...Object.entries(TEMPLATES).map(([key, template]) => {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = template.label;
      return option;
    })
  );
  elements.templateListbox.replaceChildren(...Object.entries(TEMPLATES).map(([key, template]) => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "template-option";
    option.id = `template-option-${key}`;
    option.dataset.template = key;
    option.setAttribute("role", "option");
    option.tabIndex = -1;
    const label = document.createElement("span");
    label.textContent = template.label;
    option.append(label, icon("check"));
    option.addEventListener("click", () => {
      closeTemplatePicker();
      selectTemplate(key);
      elements.templateTrigger.focus({ preventScroll: true });
    });
    return option;
  }));
  elements.templateSelect.hidden = true;
  elements.templateTrigger.hidden = false;
}

export function syncTemplatePicker() {
  elements.templateValue.textContent = getTemplate().label;
  elements.templateListbox.querySelectorAll<HTMLElement>("[role=option]").forEach((option) => {
    option.setAttribute("aria-selected", String(option.dataset.template === elements.templateSelect.value));
  });
}

export function closeTemplatePicker() {
  const restoreFocus = elements.templateListbox.contains(document.activeElement);
  elements.templateListbox.hidden = true;
  elements.templateTrigger.setAttribute("aria-expanded", "false");
  elements.templateTrigger.removeAttribute("aria-activedescendant");
  templateSearch = "";
  if (restoreFocus) elements.templateTrigger.focus({ preventScroll: true });
}

function activateTemplateOption(index: number) {
  const options = [...elements.templateListbox.children];
  activeTemplateOption = Math.max(0, Math.min(index, options.length - 1));
  options.forEach((option, position) => option.classList.toggle("is-active", position === activeTemplateOption));
  const active = options[activeTemplateOption];
  elements.templateTrigger.setAttribute("aria-activedescendant", active.id);
  active.scrollIntoView({ block: "nearest", inline: "nearest" });
}

export function fitTemplatePicker() {
  if (elements.templateListbox.hidden) return;
  const top = elements.templateListbox.getBoundingClientRect().top;
  elements.templateListbox.style.maxHeight = `${Math.max(0, Math.min(260, innerHeight - top - 8))}px`;
}

export function openTemplatePicker() {
  closeMenus();
  elements.templateListbox.hidden = false;
  elements.templateTrigger.setAttribute("aria-expanded", "true");
  fitTemplatePicker();
  activateTemplateOption(Object.keys(TEMPLATES).indexOf(elements.templateSelect.value));
}

export function handleTemplateKey(event: KeyboardEvent) {
  const open = !elements.templateListbox.hidden;
  if (event.key === "Tab" || event.key === "Escape") {
    closeTemplatePicker();
    if (open && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); }
    return;
  }
  if (["Enter", " ", "ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
    event.preventDefault();
    if (!open) openTemplatePicker();
    if (event.key === "Home") activateTemplateOption(0);
    else if (event.key === "End") activateTemplateOption(Object.keys(TEMPLATES).length - 1);
    else if (open && ["ArrowDown", "ArrowUp"].includes(event.key)) {
      activateTemplateOption(activeTemplateOption + (event.key === "ArrowDown" ? 1 : -1));
    } else if (open && ["Enter", " "].includes(event.key)) {
      (elements.templateListbox.children[activeTemplateOption] as HTMLElement).click();
    }
    return;
  }
  if (event.key.length !== 1 || event.ctrlKey || event.altKey || event.metaKey) return;
  event.preventDefault();
  if (!open) openTemplatePicker();
  const now = Date.now();
  templateSearch = (now - templateSearchTime < 700 ? templateSearch : "") + event.key.toLocaleLowerCase("de");
  templateSearchTime = now;
  const index = Object.values(TEMPLATES).findIndex((template) => template.label.toLocaleLowerCase("de").startsWith(templateSearch));
  if (index >= 0) activateTemplateOption(index);
}
