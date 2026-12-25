# Actual demo screenshots

Captured locally on 2026-12-19 from the public applications with a disposable,
migration-seeded database. Desktop images are 1440 × 1000 pixels; mobile images
are 390 × 844 pixels. All originals are viewport screenshots encoded as WebP. Responsive desktop
variants have widths of 480, 640, 768 and 960 pixels; mobile variants are 256 and 320
pixels wide. Gallery links still open the original image.

The main README uses 240 × 240 pixel thumbnails of the existing carousel covers
in `../portfolio-covers/`; clicking a cover opens the original demo screenshot.

| File prefix | Actual demo route | Captured state |
| --- | --- | --- |
| `online-shop` | `/shop/` | Seeded cake catalog; mobile view scrolled to the first product. |
| `vertragsgenerator` | `/vertragsgenerator/?template=rent` | Rental-contract editor filled with its own fictional example. |
| `enbt-botanic` | `/botanic/?tab=plants` | Plant collection of a fictional sample account in the disposable database; the plant pictures are own drawings from `scripts/preview_plants.ts`. |
| `wohnungssuche-bodensee` | `/wohnungssuche/` | Desktop dashboard; mobile offers with their match score. The application's own local demo listings are used. |
| `trainer-max` | `/static/portfolio/trainer-max/index.html` | Desktop start view; mobile shows a real message built by the page's Python from fictional sample answers. |
| `sprachdienstleistungen` | `/deutschlive/` | Desktop landing page in German; mobile shows the public bakery lesson (`/deutschlive/learn`) with its bilingual learning content. |

Browser requests to external HTTP(S) origins were blocked. The server's external
API requests were also blocked through a loopback proxy, so the Botanic picture
contains no third-party photos. Local images and fonts finished loading
before capture. No payment or live customer data was used; only Botanic is signed
in, with its sample account. Existing
software content, branding and attribution were preserved.

## Reproduce

Start the disposable server in one terminal:

```sh
PORTFOLIO_PREVIEW_DATA=1 HTTP_PROXY=http://127.0.0.1:9 HTTPS_PROXY=http://127.0.0.1:9 ALL_PROXY=http://127.0.0.1:9 NO_PROXY=127.0.0.1,localhost server/.venv/bin/python scripts/run_browser_checks.py
```

Run the capture from the repository root in another terminal, then stop the
server with Ctrl+C:

```sh
frontend/node_modules/.bin/tsx scripts/capture_portfolio_previews.ts
```

Optional project slugs limit the capture, for example:

```sh
frontend/node_modules/.bin/tsx scripts/capture_portfolio_previews.ts online-shop
```

The script uses the installed frontend Playwright browser and Pillow in the
server virtual environment. Temporary PNG intermediates are removed.

Rebuild the picture shown when a portfolio link is shared
(`../beirit-web-share.jpg`, 1200 × 630) after a new capture:

```sh
frontend/node_modules/.bin/tsx scripts/build_share_image.ts
```

Regenerate responsive candidates from existing original files without recapturing:

```sh
server/.venv/bin/python scripts/build_responsive_image_variants.py server/assets/images/portfolio-previews/*-desktop.webp --widths 480 640 768 960
server/.venv/bin/python scripts/build_responsive_image_variants.py server/assets/images/portfolio-previews/*-mobile.webp --widths 256 320
server/.venv/bin/python scripts/build_responsive_image_variants.py server/assets/images/portfolio-covers/*-cover-v1.webp --widths 240 480 640 768 960
```

The drifting previews behind the home headline use their own lighter variant, as
they are only shown dimmed in the background:

```sh
server/.venv/bin/python scripts/build_responsive_image_variants.py server/assets/images/portfolio-previews/*-desktop.webp --widths 400 --quality 70
```

Add `--missing-only` to retain existing variants. Originals remain unchanged.
