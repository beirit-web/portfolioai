/** Settings and contract templates from the page. */
import type { ContractConfig } from "./types.ts";

export const config: ContractConfig = JSON.parse(document.querySelector("#contract-config").textContent);
export const TEMPLATES = config.templates;
export const csrfToken = document.querySelector<HTMLInputElement>("[name=csrfmiddlewaretoken]").value;
export const OPTIONAL_FIELDS = new Set(config.optionalFields);
