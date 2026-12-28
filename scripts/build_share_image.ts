/**
 * Build the 1200 × 630 preview shown when a portfolio link is shared.
 *
 * Uses the captured demo screenshots; run capture_portfolio_previews.ts first.
 * Then run: frontend/node_modules/.bin/tsx scripts/build_share_image.ts
 */
import { chromium } from "../frontend/node_modules/@playwright/test";
import fs from "node:fs";
import path from "node:path";

const images = path.resolve(__dirname, "../server/assets/images");
const output = path.join(images, "beirit-web-share.jpg");

function embedded(file: string, type: string) {
  return `data:image/${type};base64,${fs.readFileSync(path.join(images, file)).toString("base64")}`;
}

const screenshots = ["sprachdienstleistungen-desktop", "vertragsgenerator-desktop", "enbt-botanic-desktop"]
  .map(name => `<img class="shot" alt="" src="${embedded(`portfolio-previews/${name}-768.webp`, "webp")}">`).join("");

const html = `<!doctype html><html lang="de"><style>
  * { box-sizing: border-box; margin: 0; }
  body { position: relative; width: 1200px; height: 630px; overflow: hidden; color: #fff;
    background: linear-gradient(120deg, #0b1f3a, #0f3f55 60%, #115e59); font-family: system-ui, sans-serif; }
  .copy { position: absolute; left: 64px; top: 0; width: 440px; height: 630px; display: flex; flex-direction: column; justify-content: center; }
  .brand { font-size: 68px; line-height: 1.05; font-weight: 800; letter-spacing: -.02em; }
  .name { margin-top: 18px; font-size: 34px; font-weight: 600; color: #99f6e4; }
  .text { margin-top: 26px; font-size: 27px; line-height: 1.4; color: #e2e8f0; }
  .shots { position: absolute; left: 540px; top: -18px; width: 960px; display: grid; grid-template-columns: 1fr 1fr; gap: 22px; transform: rotate(-5deg); }
  .shot { display: block; width: 100%; border-radius: 14px; border: 3px solid #ffffff; box-shadow: 0 18px 40px #0008; }
  .shot:nth-child(2) { grid-column: 2; grid-row: 1 / span 2; align-self: center; }
</style><body>
  <div class="shots">${screenshots}</div>
  <div class="copy"><p class="brand">Beirit Web</p><p class="name">Eugen · Webentwicklung</p>
  <p class="text">Projekte zum Ausprobieren: Lernplattform, Vertragsgenerator und Pflanzenhelfer.</p></div>
</body></html>`;

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => Promise.all([...document.images].map(image => image.decode())));
    await page.screenshot({ path: output, type: "jpeg", quality: 86 });
  } finally {
    await browser.close();
  }
  console.log(`${path.relative(process.cwd(), output)} ${fs.statSync(output).size} bytes`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
