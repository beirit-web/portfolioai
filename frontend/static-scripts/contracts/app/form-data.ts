/** The chosen template and the current answers. */
import { TEMPLATES } from "./config.ts";
import { elements } from "./dom.ts";

export function getTemplate() {
  return TEMPLATES[elements.templateSelect.value] ?? TEMPLATES.rent;
}

export function getData(template = getTemplate()) {
  return Object.fromEntries(template.fields.map(([, , name]) => [name, (elements.form.elements.namedItem(name) as ContractField)?.value || ""]));
}

export function requestBody() {
  return new URLSearchParams({ template: elements.templateSelect.value, ...getData() });
}

export function documentKey() {
  return requestBody().toString();
}

export function getGroups(template = getTemplate()) {
  return Array.from(new Map(template.fields.map(([groupKey, groupLabel]) => [groupKey, groupLabel])).entries());
}

export function getFieldMeta(name: string, template = getTemplate()): { groupKey?: string; groupLabel?: string; label: string } {
  const field = template.fields.find(([, , fieldName]) => fieldName === name);
  return field ? { groupKey: field[0], groupLabel: field[1], label: field[3] } : { label: name };
}
