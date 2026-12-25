import fs from "node:fs";
import path from "node:path";
import { buildSync } from "esbuild";
import ts from "typescript";

const workspace = path.resolve(__dirname, "../..");
const sources = path.join(workspace, "frontend/static-scripts");

/** Source folder → folder from which Django or the app serves the JavaScript. */
export const outputs: Record<string, string> = {
  "botanic": "server/botanic/static/botanic",
  "contracts": "server/contracts/static/contracts",
  "shop": "server/shop/static/shop",
  "site": "server/assets/js",
  "sprachdienstleistungen": "apps/sprachdienstleistungen-preparation",
  "wohnungssuche": "apps/wohnungssuche/public",
};

// The server reads the translations as JSON and puts the navigation inline.
const withoutNotice = new Set(["sprachdienstleistungen/translations-data.ts", "site/impressum-nav.ts"]);

const notice = (name: string) => `/* Generated from frontend/static-scripts/${name}; edit the source. */\n`;

/** Joins a script and the modules it imports to one readable classic script. */
function bundle(name: string) {
  const { outputFiles } = buildSync({
    absWorkingDir: sources,
    entryPoints: [name],
    bundle: true,
    format: "iife",
    target: "esnext",
    charset: "utf8",
    write: false,
  });
  return notice(name) + outputFiles[0].text;
}

/** Only removes the types: the scripts stay readable classic scripts. */
export function compile(source: string, name: string) {
  if (/^import (?!type\b)/m.test(source)) return bundle(name);
  const { outputText } = ts.transpileModule(source, {
    fileName: name,
    compilerOptions: {
      target: ts.ScriptTarget.ESNext,
      module: ts.ModuleKind.ESNext,
      newLine: ts.NewLineKind.LineFeed,
      alwaysStrict: false,
    },
  });
  return withoutNotice.has(name) ? outputText : notice(name) + outputText;
}

export function staticScripts() {
  return Object.entries(outputs).flatMap(([folder, target]) => fs.readdirSync(path.join(sources, folder))
    .filter(file => file.endsWith(".ts") && !file.endsWith(".d.ts"))
    .map(file => {
      const name = `${folder}/${file}`;
      return {
        name,
        output: path.join(workspace, target, file.replace(/\.ts$/, ".js")),
        code: compile(fs.readFileSync(path.join(sources, name), "utf8"), name),
      };
    }));
}

if (require.main === module) {
  const scripts = staticScripts();
  for (const { output, code } of scripts) {
    // The container build contains only a part of the served folders.
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, code);
  }
  console.log(`Built ${scripts.length} browser scripts from TypeScript.`);
}
