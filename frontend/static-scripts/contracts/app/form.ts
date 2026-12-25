/** The form of the chosen template. */
import { config, TEMPLATES, csrfToken, OPTIONAL_FIELDS } from "./config.ts";
import { elements, setText } from "./dom.ts";
import { getTemplate, getGroups } from "./form-data.ts";
import { STORAGE_PREFIX, setStorageBadge, readDraft, cancelPendingSave, saveDraft, flushPendingSave } from "./storage.ts";
import { closeMenus, showToast, selectSection, renderStepList } from "./view.ts";
import { syncTemplatePicker } from "./template-picker.ts";
import { touchedFields } from "./validation.ts";
import { updatePreview } from "./preview.ts";

let activeTemplateKey = config.selectedTemplate;
export let validationFields: { field: ContractField; error: Element | null; group: string }[] = [];

export function applyData(data: Record<string, string>) {
  Object.entries(data || {}).forEach(([key, fieldValue]) => {
    const field = elements.form.elements.namedItem(key);
    if (field) (field as ContractField).value = fieldValue;
  });
}

export function selectTemplate(key: string, force = false) {
  if (!TEMPLATES[key] || (!force && elements.templateSelect.value === key)) return;
  flushPendingSave(activeTemplateKey);
  elements.templateSelect.value = key;
  renderForm();
}

export function renderForm({ reuseFields = false } = {}) {
  activeTemplateKey = elements.templateSelect.value;
  touchedFields.clear();
  syncTemplatePicker();
  const template = getTemplate();
  elements.templateSummary.textContent = template.summary;
  const groups = getGroups(template);
  const groupNodes = reuseFields ? null : groups.map(([groupKey, groupLabel], index) => {
    const group = document.createElement("fieldset");
    group.className = "field-group";
    group.dataset.group = groupKey;

    const legend = document.createElement("legend");
    const number = document.createElement("span");
    number.textContent = String(index + 1).padStart(2, "0");
    legend.append(number, document.createTextNode(groupLabel));
    group.append(legend);

    const grid = document.createElement("div");
    grid.className = "field-grid";

    template.fields
      .filter(([fieldGroup]) => fieldGroup === groupKey)
      .forEach(([, , name, label, type, placeholder]) => {
        const wrapper = document.createElement("div");
        wrapper.className = `field ${type === "textarea" ? "field--wide" : ""}`;

        const labelElement = document.createElement("label");
        labelElement.htmlFor = name;
        labelElement.textContent = label;
        const annotation = document.createElement("span");
        annotation.className = OPTIONAL_FIELDS.has(name) ? "field-optional" : "required-mark";
        annotation.textContent = OPTIONAL_FIELDS.has(name) ? "Optional" : "*";
        if (!OPTIONAL_FIELDS.has(name)) annotation.setAttribute("aria-hidden", "true");
        labelElement.append(annotation);

        const input = type === "textarea" ? document.createElement("textarea")
          : type === "select" ? document.createElement("select") : document.createElement("input");
        input.id = name;
        input.name = name;
        input.required = !OPTIONAL_FIELDS.has(name);
        input.autocomplete = "off";
        input.setAttribute("aria-describedby", `${name}-error`);
        if (input instanceof HTMLSelectElement) {
          input.append(new Option("Bitte wählen", ""), ...(template.choices?.[name] || []).map(choice => new Option(choice, choice)));
        } else {
          input.placeholder = placeholder;
        }
        if (type !== "textarea" && type !== "select") (input as HTMLInputElement).type = type;
        if (type === "number") {
          (input as HTMLInputElement).step = "0.01";
          (input as HTMLInputElement).min = "0";
        } else if (type !== "date" && !(input instanceof HTMLSelectElement)) {
          input.maxLength = 5000;
        }

        const error = document.createElement("small");
        error.id = `${name}-error`;

        let control: HTMLElement = input;
        if (type === "number") {
          control = document.createElement("div");
          control.className = "amount-control";
          const currency = document.createElement("span");
          currency.className = "field-unit";
          currency.textContent = "€";
          currency.setAttribute("aria-hidden", "true");
          input.setAttribute("aria-label", `${label} in Euro`);
          control.append(input, currency);
        }
        wrapper.append(labelElement, control, error);
        grid.append(wrapper);
      });

    group.append(grid);
    return group;
  });

  if (groupNodes) {
    elements.form.replaceChildren(...groupNodes);
    for (const [name, value] of Object.entries({ csrfmiddlewaretoken: csrfToken, template: elements.templateSelect.value })) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = value;
      elements.form.prepend(input);
    }
  } else {
    elements.form.querySelectorAll<HTMLTextAreaElement>('input:not([type="hidden"]), textarea').forEach((field) => {
      field.defaultValue = "";
    });
    elements.form.querySelectorAll<HTMLOptionElement>("select option").forEach((option) => { option.defaultSelected = false; });
  }
  validationFields = Array.from(elements.form.querySelectorAll<ContractField>('input:not([type="hidden"]), textarea, select'), field => ({
    field,
    error: document.getElementById(`${field.id}-error`),
    group: field.closest<HTMLElement>('[data-group]')?.dataset.group,
  }));
  renderStepList();
  selectSection(getGroups()[0][0]);
  const draft = readDraft();
  if (draft) {
    applyData(draft);
    setStorageBadge("Entwurf geladen", "saved");
  } else {
    // A new draft starts empty; the grey placeholders show what belongs in each field.
    setStorageBadge("Lokal", "");
  }
  updatePreview();
}

export function updateStartChoice() {
  elements.startChoice.hidden = validationFields.some(({ field }) => field.value.trim());
}

/** Show a conditional field, and require it, only while its condition applies. */
export function syncConditions() {
  for (const [name, [other, answer]] of Object.entries(getTemplate().conditions || {})) {
    const field = elements.form.elements.namedItem(name) as ContractField;
    const active = (elements.form.elements.namedItem(other) as ContractField).value === answer;
    const wrapper = field.closest<HTMLElement>(".field");
    if (wrapper.hidden === active) wrapper.hidden = !active;
    field.required = active;
    const annotation = field.labels[0].querySelector(".field-optional, .required-mark");
    annotation.className = "required-mark";
    annotation.setAttribute("aria-hidden", "true");
    setText(annotation, "*");
  }
}

export function fillSample() {
  closeMenus();
  Object.entries(getTemplate().sample).forEach(([key, sampleValue]) => {
    const field = elements.form.elements.namedItem(key);
    if (field) (field as ContractField).value = sampleValue;
  });
  updatePreview();
  saveDraft();
}

/** Remove every draft, the draft library, logo and font size of this tool from this browser. */
export function clearAllLocalData() {
  closeMenus();
  if (!confirm("Alle Entwürfe, die Ablage und das Logo in diesem Browser löschen? Das lässt sich nicht rückgängig machen.")) return;
  cancelPendingSave();
  try {
    Object.keys(localStorage).filter(key => key.startsWith(STORAGE_PREFIX)).forEach(key => localStorage.removeItem(key));
  } catch {
    showToast("Löschen nicht möglich");
    return;
  }
  location.reload();
}
