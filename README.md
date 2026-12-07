# Halftone

A calm, colour e-paper style launcher for Samsung Tizen TVs, built for the S90H. It looks like matte paper printed in soft inks, with a slowly moving halftone wallpaper.

- **Website and docs:** https://ranjandas.github.io/halftone/ ([install guide](https://ranjandas.github.io/halftone/install.html), [user guide](https://ranjandas.github.io/halftone/guide.html))
- **Live demo:** https://ranjandas.github.io/halftone/demo/
- **What's next:** [docs/TODO.md](docs/TODO.md)

## Project layout

| Path | What it is |
| --- | --- |
| `app/` | The launcher as a Tizen web app: `index.html` (markup), `core.js` (pure logic), `tailwind.css` (built), `config.xml`, `icon.png` |
| `app/js/` | UI code, one classic script per area, loaded in order: `base` (helpers), `data`, `words`, `storage`, `profiles`, `weather`, `calendar`, `backup`, `wallpaper`, `home`, `settings`, `overlays`, `input`, `main` (start-up). Top-level names are shared between them, so a new file goes in `index.html` before the files that use it |
| `app/css/launcher.css` | Hand-written styles: wallpaper, the TV render path, focus, overlays |
| `app/fonts/` | Literata and Figtree (SIL Open Font License) |
| `site/` | The GitHub Pages website: home, install guide, user guide |
| `test/unit/` | Unit tests for `app/core.js` (Node's built-in test runner) |
| `test/e2e/` | Browser tests that drive the launcher with remote keys, plus site checks (Playwright) |
| `scripts/` | `serve.js` (local static server), `build-site.js` (builds `dist/` for Pages), `package-wgt.js` (unsigned `.wgt`), `deploy.js` (build, sign, install and launch on a TV), `diag-server.js` and `tv-diag.js` (diagnostics on a retail TV) |

## Develop

```sh
npm install
npm run build        # builds app/tailwind.css and the site into dist/
npm run serve        # http://localhost:4173/app/ (launcher) and /dist/ (site)
```

The keyboard stands in for the remote: arrows, Enter (hold on an app tile to move it), Esc for Back, S for settings, M to move a tile, and 1 to 4 for the red, green, yellow and blue buttons.

## Test

```sh
npm test                         # unit + browser tests
npm run test:unit                # logic only, no browser
npx playwright install chromium  # once, before the first browser run
npm run test:e2e
```

Set `PW_CHANNEL=chrome` to run the browser tests in an installed Chrome. CI runs everything on each push and pull request.

## Install on a TV

See the [install guide](https://ranjandas.github.io/halftone/install.html). In short: turn on Developer Mode on the TV, create a Samsung certificate in Tizen Studio, then:

```sh
TV_HOST=192.168.1.50 TIZEN_PROFILE=halftone npm run deploy
```

That builds the CSS, signs with your certificate profile, installs and launches. Add `-- --release v0.2.0` to install a release instead, or `-- --dry-run` to see the commands. When something only goes wrong on the TV, see [docs/debugging-on-tv.md](docs/debugging-on-tv.md) for the diagnostics server (`npm run diag`).

## Publishing the site

The `Deploy site to GitHub Pages` workflow publishes `dist/` on every push to `main`. In the repository's **Settings › Pages**, set **Source** to **GitHub Actions** once.

Halftone is an independent project and is not affiliated with Samsung.
