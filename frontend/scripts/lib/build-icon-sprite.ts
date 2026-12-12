import fs from "node:fs";
import path from "node:path";
import * as lucide from "lucide-react";

const ATTRIBUTE_ESCAPES: Record<string, string> = { "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" };
const escapeAttribute = (value: unknown) => String(value).replace(/[&"<>]/g, character => ATTRIBUTE_ESCAPES[character]);

export default function buildIconSprite({ icons, app, description }: { icons: Record<string, string>; app: string; description: string }) {
  const symbols = Object.entries(icons).map(([name, exportName]) => {
    const nodes = (lucide as Record<string, any>)[exportName].render({}, null).props.iconNode;
    const markup = nodes.map(([tag, attributes]: [string, Record<string, unknown>]) => {
      const attrs = Object.entries(attributes).filter(([key]) => key !== "key")
        .map(([key, value]) => `${key}="${escapeAttribute(value)}"`).join(" ");
      return `<${tag} ${attrs}/>`;
    }).join("");
    return `<symbol id="${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${markup}</symbol>`;
  });

  const destination = path.resolve(__dirname, "../../../server", app, "static", app, "icons.svg");
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, `<svg xmlns="http://www.w3.org/2000/svg">\n${symbols.join("\n")}\n</svg>\n`);
  console.log(`Generated ${symbols.length} ${description}`);
}
