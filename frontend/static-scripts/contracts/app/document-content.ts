/** Turns the contract text into the layout of the document. */
import type { ContractTemplate } from "./types.ts";
import { TEMPLATES } from "./config.ts";
import { icon } from "./dom.ts";

function previewText(content: string) {
  const lines = content.trim().split("\n");
  // Only replace the two signature placeholders added by the source template.
  // A sentence beginning with "Unterschrift" can also be a user's agreement.
  for (let count = 0; count < 2; count += 1) {
    if (/^Unterschrift (?:Verkäufer|Käufer|Vermieter|Mieter|Auftraggeber|Auftragnehmer): _+\s*$/.test(lines.at(-1))) lines.pop();
  }
  lines.shift();
  return lines.join("\n").trim();
}

function renderPreviewText(content: string) {
  const body = document.createElement("div");
  body.className = "preview-text";
  const blocks = previewText(content).split(/\n\s*\n/);
  let section: HTMLElement = body;
  let parties: HTMLDivElement;

  function appendParagraph(parent: HTMLElement, text: string) {
    if (!text) return;
    const lines = text.split("\n");
    const facts = lines.map(line => line.match(/^([^:\n]{1,40}):\s+(.+)$/));
    if (facts.every(Boolean)) {
      const list = document.createElement("dl");
      list.className = "document-facts";
      facts.forEach(([, label, value]) => {
        const row = document.createElement("div");
        const term = document.createElement("dt");
        const description = document.createElement("dd");
        term.textContent = label;
        description.textContent = value;
        row.append(term, description);
        list.append(row);
      });
      parent.append(list);
    } else {
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      parent.append(paragraph);
    }
  }

  blocks.forEach((block, index) => {
    const text = block.trim();
    const party = section === body && text.match(/^(?:(Zwischen|und)\n)?(Verkäufer|Käufer|Vermieter|Mieter|Auftraggeber|Auftragnehmer):\n([\s\S]+)$/);
    if (party) {
      if (!parties) {
        parties = document.createElement("div");
        parties.className = "document-parties";
        body.append(parties);
      }
      const card = document.createElement("section");
      card.className = "document-party";
      const label = document.createElement("h4");
      label.textContent = `${party[1] ? `${party[1]} · ` : ""}${party[2]}`;
      const details = document.createElement("p");
      details.textContent = party[3];
      card.append(label, details);
      parties.append(card);
      return;
    }
    const clause = text.match(/^(\d+)\.\s+([^\n]+)(?:\n([\s\S]*))?$/);
    if (clause) {
      section = document.createElement("section");
      section.className = "document-clause";
      const heading = document.createElement("h4");
      heading.className = "clause-heading";
      const number = document.createElement("span");
      number.className = "clause-number";
      number.textContent = `${clause[1]}.`;
      const title = document.createElement("span");
      title.textContent = clause[2];
      heading.append(number, title);
      section.append(heading);
      appendParagraph(section, clause[3]);
      body.append(section);
      return;
    }
    if (index === blocks.length - 1 && /,\s*(?:\d{2}\.\d{2}\.\d{4}|_+)$/.test(text)) {
      const closing = document.createElement("p");
      closing.className = "document-closing";
      closing.textContent = text;
      body.append(closing);
      return;
    }
    appendParagraph(section, text);
  });
  return body;
}

function renderSignatureArea(template: ContractTemplate) {
  const wrapper = document.createElement("section");
  wrapper.className = "signature-area";

  const title = document.createElement("h4");
  title.textContent = "Unterschriften";
  wrapper.append(title);

  const grid = document.createElement("div");
  grid.className = "signature-grid";
  template.signatures.forEach((label) => {
    const card = document.createElement("div");
    card.className = "signature-card";

    const line = document.createElement("span");
    line.className = "signature-line";
    line.setAttribute("aria-hidden", "true");

    const caption = document.createElement("span");
    caption.className = "signature-label";
    caption.textContent = label;

    const meta = document.createElement("small");
    meta.textContent = "Ort, Datum und Unterschrift";

    card.append(line, caption, meta);
    grid.append(card);
  });

  wrapper.append(grid);
  return wrapper;
}

function createRentalDocument(template: ContractTemplate, values: Record<string, string>) {
  const node = (tag: string, className: string, text?: string) => {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const value = (name: string, fallback = "______________________________") => values[name] || fallback;
  const clause = (number: string, title: string, text?: string) => {
    const section = node("section", "document-clause");
    section.dataset.clause = number;
    const heading = node("h4", "clause-heading");
    heading.append(node("span", "clause-number", `${number}.`), node("span", "", title));
    section.append(heading);
    if (text !== undefined) section.append(node("p", "", text));
    return section;
  };
  const documentBody = node("div", "rental-document");
  const masthead = node("div", "document-masthead");
  masthead.append(node("span", "", "WOHNRAUM · MIETVEREINBARUNG"), node("span", "", "ENTWURF"));
  const titleRow = node("header", "rental-title-row");
  const titleCopy = node("div", "rental-title-copy");
  titleCopy.append(node("h3", "document-title", template.label),
    node("p", "rental-subtitle", "Vereinbarung zwischen Vermieter und Mieter"));
  const symbol = node("span", "rental-symbol");
  symbol.append(icon("house"));
  titleRow.append(titleCopy, symbol);

  const body = node("div", "preview-text");
  const parties = node("div", "document-parties");
  for (const [name, label] of [["vermieter", "Vermieter"], ["mieter", "Mieter"]]) {
    const card = node("section", "document-party");
    card.append(node("h4", "", label), node("p", "", value(name)));
    parties.append(card);
  }
  body.append(node("p", "rental-introduction", "Zwischen den folgenden Vertragsparteien wird dieser Mietvertrag geschlossen."), parties);
  const property = node("div", "rental-property-grid");
  property.append(clause("1", "Mietobjekt", value("adresse")),
    clause("2", "Mietdauer", value("laufzeit", `Der Mietbeginn ist der ${value("beginn", "________________")}.`)));
  const payments = clause("3", "Miete und Kaution");
  payments.classList.add("rental-payments");
  const amounts = node("dl", "rental-payment-grid");
  for (const [name, label] of [["miete", "Monatliche Kaltmiete"], ["nebenkosten", "Nebenkosten-Vorauszahlung"], ["gesamtmiete", "Gesamtmiete"], ["kaution", "Kaution"]]) {
    const amount = node("div", "rental-amount");
    amount.append(node("dt", "", label), node("dd", "", value(name, "________________ EUR")));
    amounts.append(amount);
  }
  const due = node("div", "rental-due");
  due.append(node("dt", "", "Zahlungsfrist"), node("dd", "", value("zahlbarBis")));
  amounts.append(due);
  payments.append(amounts);
  if (values.nebenkostenhinweis) payments.append(node("p", "rental-costs-note", values.nebenkostenhinweis));
  body.append(property, payments,
    clause("4", "Übergabezustand", value("uebergabe", "Der Übergabezustand wird bei Übergabe dokumentiert.")),
    clause("5", "Weitere Vereinbarungen", value("zusatz", "Keine zusätzlichen Vereinbarungen.")));

  const closing = node("div", "rental-closing");
  const place = node("div", "rental-place-date");
  place.append(node("span", "", "Ort und Datum"), node("p", "document-closing", `${value("ort")}, ${value("datum", "________________")}`));
  closing.append(place, renderSignatureArea(template));
  const footer = node("footer", "rental-document-footer");
  footer.append(node("span", "", "Mietvertrag"), node("span", "", "Vertragsentwurf · Zur Prüfung"));
  documentBody.append(masthead, titleRow, body, closing, footer);
  return documentBody;
}

// Shared by the editor and the AI result; all user content stays plain text.
export function createDocumentContent(content: string, template: ContractTemplate, documentValues?: Record<string, string>) {
  const fragment = document.createDocumentFragment();
  if (template === TEMPLATES.rent && documentValues) {
    fragment.append(createRentalDocument(template, documentValues));
    return fragment;
  }
  const masthead = document.createElement("div");
  masthead.className = "document-masthead";
  const documentType = document.createElement("span");
  documentType.textContent = "VERTRAGSVEREINBARUNG";
  const draftStatus = document.createElement("span");
  draftStatus.textContent = "ENTWURF";
  masthead.append(documentType, draftStatus);
  const heading = document.createElement("h3");
  heading.className = "document-title";
  heading.textContent = template.label;
  fragment.append(masthead, heading, renderPreviewText(content), renderSignatureArea(template));
  return fragment;
}
