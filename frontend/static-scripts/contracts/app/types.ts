/** The data the server passes to the editor. */
/** Section, section title, field name, label, input type, placeholder. */
type TemplateField = [group: string, groupLabel: string, name: string, label: string, type: string, placeholder: string];

export interface ContractTemplate {
  label: string;
  summary: string;
  fields: TemplateField[];
  signatures: string[];
  sample: Record<string, string>;
  fileName: string;
  /** Fixed answers for "select" fields, e.g. the VAT note of the web design order. */
  choices?: Record<string, string[]>;
  /** Fields that only count when another field has the given answer. */
  conditions?: Record<string, [field: string, answer: string]>;
}

export interface ContractConfig {
  templates: Record<string, ContractTemplate>;
  selectedTemplate: string;
  optionalFields: string[];
  iconsUrl: string;
  previewUrl: string;
  downloadUrl: string;
  aiUrl: string;
  aiAvailable: boolean;
}

export interface Logo {
  name: string;
  src: string;
  size: number;
  x: number;
  y: number;
}

/** The preview the server rendered for one state of the form. */
export interface ContractPreview {
  key: string;
  text: string;
  errors: Record<string, string[]>;
  invalidFields: string[];
  /** Advice per field that does not block the export. */
  hints?: Record<string, string>;
  documentValues: Record<string, string>;
}
