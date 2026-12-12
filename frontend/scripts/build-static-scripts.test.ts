import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { outputs, staticScripts } from "./build-static-scripts.ts";

const sources = path.resolve(__dirname, "../static-scripts");

test("every served browser script matches its TypeScript source", () => {
  for (const { name, output, code } of staticScripts()) {
    assert.ok(fs.readFileSync(output, "utf8") === code, `${name} changed: run npm run build:static`);
  }
});

test("every source folder has a place from which it is served", () => {
  const folders = fs.readdirSync(sources, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name);
  assert.deepEqual(folders.sort(), Object.keys(outputs).sort());
});

test("the scripts stay classic scripts without module syntax", () => {
  for (const { name, code } of staticScripts()) assert.doesNotMatch(code, /^(?:import|export)\b/m, name);
});
