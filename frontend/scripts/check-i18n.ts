/**
 * Konsistenz-Check fuer Uebersetzungen:
 * - Sammelt statische i18n-Keys aus gemeinsamen und app-eigenen Django-Templates
 * - Prueft data-i18n, data-i18n-title, data-i18n-aria-label, data-i18n-placeholder
 * - Prueft DE/RU/UK im gemeinsamen Vokabelbox-Modul; alle anderen Seiten rendert Django fertig uebersetzt
 * Exit-Code 1 bei fehlenden Keys (fuer CI/Pre-Commit nutzbar).
 */

import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
const defaultServerDir = path.resolve(__dirname, "../../server");

type Tree = Record<string, any>;

export function loadTranslations(serverDir: string): Tree {
  const vocabulary = createRequire(import.meta.url)(path.join(serverDir, "assets/vokabelbox/translations.js"));
  return Object.fromEntries(["de", "ru", "uk"].map(language => [language, { vocab: vocabulary[language] }]));
}

const collectHtmlFiles = (dir: string): string[] => {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return collectHtmlFiles(fullPath);
    }
    return entry.isFile() && entry.name.endsWith(".html") ? [fullPath] : [];
  });
};

export function collectTemplateFiles(serverDir: string) {
  const roots = [path.join(serverDir, "templates")];
  for (const entry of fs.readdirSync(serverDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    const templates = path.join(serverDir, entry.name, "templates");
    if (fs.existsSync(templates) && fs.statSync(templates).isDirectory()) roots.push(templates);
  }
  return roots.flatMap(collectHtmlFiles).sort();
}

export function collectKeys(files: string[]) {
  const keys = new Map();
  const attributes = /\bdata-i18n(?:-title|-aria-label|-placeholder)?\s*=\s*(["'])(.*?)\1/gs;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    for (const [, , key] of content.matchAll(attributes)) {
      if (!key || /[{}]/.test(key)) continue;
      if (!keys.has(key)) keys.set(key, []);
      if (!keys.get(key).includes(file)) keys.get(key).push(file);
    }
  }
  return keys;
}

const getNested = (dict: unknown, pathStr: string) =>
  pathStr.split(".").reduce((acc: any, key) => (acc != null && Object.hasOwn(acc, key) ? acc[key] : undefined), dict);

export function missingTranslations(keys: Map<string, string[]>, translations: Tree) {
  const missing = [];
  for (const [key, files] of keys) {
    const absent = ["de", "ru", "uk"].filter(language => getNested(translations[language], key) === undefined);
    if (absent.length) missing.push({ key, languages: absent, files });
  }
  return missing;
}

function main() {
  const files = collectTemplateFiles(defaultServerDir);
  const keys = collectKeys(files);
  const missing = missingTranslations(keys, loadTranslations(defaultServerDir));
  if (missing.length) {
    console.error("Fehlende Uebersetzungen:");
    for (const { key, languages, files } of missing) {
      console.error(`- ${key} (${languages.join(", ")}): ${files.map(file => path.relative(defaultServerDir, file)).join(", ")}`);
    }
    return 1;
  }
  console.log(`OK: ${keys.size} Keys in ${files.length} Templates abgedeckt (DE/RU/UK).`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) process.exitCode = main();
