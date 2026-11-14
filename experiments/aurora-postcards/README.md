# Aurora Postcards

A standalone, buildless WebGL2 experiment. No dependencies, external assets, network APIs, or backend.

Serve this folder with any static HTTP server, for example:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000. JavaScript modules require HTTP rather than opening the HTML directly from disk.

- `settings.js`: presets, seed hashing, saved-settings validation.
- `renderer.js`: procedural WebGL2 landscape and animation lifecycle.
- `app.js`: controls, local storage, favourites, PNG export.
- `styles.css` and `index.html`: responsive, keyboard-accessible interface.

The same seed, preset, and settings reproduce the same scene at the same canvas size and animation time. Reloading or restoring a favourite restarts time at zero. Motion stops when paused, at speed zero, or in a hidden tab. Reduced-motion users start paused. The landscape composition adapts to the viewport; exact pixels may differ between GPU/browser implementations.

Settings and up to 24 favourites are saved under `aurora-postcards:v1` in localStorage, scoped to the origin. PNG export saves the current canvas frame without interface overlays at the current rendering resolution (at most 1.3 megapixels). Lake reflections, mountains, stars, and light curtains are procedural; there are no photographs.

## Verification

`qa/browser.cjs` covers seed repeatability using exported PNG hashes, presets and reflections, animation/pause, favourite restoration and removal, image export, desktop/mobile widths, reduced motion, unavailable WebGL2, context loss/restoration, and corrupt or unavailable browser storage. All 16 scenarios passed in Chromium with software WebGL2 rendering. Desktop and mobile screenshots were also inspected. Other browser engines and real mobile GPUs have not been tested.

To rerun, start the static server and run `node qa/browser.cjs` in an environment with Playwright available. Optional environment variables: `AURORA_URL` (defaults to `http://127.0.0.1:8766`), `PLAYWRIGHT_MODULE` (path to an existing Playwright installation), `CHROMIUM_PATH` (browser executable), and `AURORA_QA_OUTPUT` (screenshot/results directory; defaults to `/private/tmp/aurora-qa`). No QA dependencies are loaded by the application.

## Gallery integration

The standalone experiment is now at `/Users/dragoon/Documents/ChatGPT/Experiments/aurora-postcards`. All 13 moved files were verified against the tested archive before this note was updated. The operating system still denies access to the existing gallery directory listing and README, so its index entry remains pending. Once accessible, inspect the gallery conventions and add a matching entry linking to `aurora-postcards/`. No existing gallery files have been modified, and no commits or PRs have been created.
