import fs from "node:fs";
import path from "node:path";
import { transformSync } from "esbuild";

// The scripts of these pages are built by build-static-scripts.ts.
const css = path.resolve(__dirname, "../../server/assets/css");
const { code } = transformSync(fs.readFileSync(path.join(css, "account-pages.css"), "utf8"), { loader: "css", minify: true, target: "es2020" });
fs.writeFileSync(path.join(css, "account-pages.min.css"), `/* Generated from assets/css/account-pages.css; edit the source. */\n${code}`);
console.log("Built the account stylesheet.");
