import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { HERO_PROJECT_COLUMNS, heroProjectPreview } from "./heroProjects.ts";

test("every project drifting behind the hero has its screenshot", () => {
  for (const slug of new Set(HERO_PROJECT_COLUMNS.flat())) {
    const file = new URL(`../../../../../server/assets${heroProjectPreview(slug).replace(/^\/static/, "")}`, import.meta.url);
    assert.ok(existsSync(file), `missing ${heroProjectPreview(slug)}`);
  }
});

test("each column is long enough to loop and starts with a different project", () => {
  for (const column of HERO_PROJECT_COLUMNS) assert.ok(column.length >= 4);
  assert.equal(new Set(HERO_PROJECT_COLUMNS.map(column => column[0])).size, HERO_PROJECT_COLUMNS.length);
});
