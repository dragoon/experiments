# Interactive Experiments

A static gallery for small browser-native interaction, audio, and visual experiments.

Live gallery: [prokofyev.ch/experiments/](https://prokofyev.ch/experiments/)

## Structure

```text
index.html
manifest.json
shared/
  gallery.css
  gallery.js
experiments/
  guitar-strings/
    index.html
    js/
cloudflare/
  worker.mjs
  wrangler.jsonc
```

Each experiment lives in its own folder under `experiments/` and can be opened directly. Add new experiments by creating a folder and adding an entry to `manifest.json`. Keep manifest paths relative to the repository root, for example `experiments/guitar-strings/`.

## Local development

From the repository root, run:

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000/](http://localhost:8000/) to view the gallery.

## Deployment

Cloudflare Pages publishes the static files from the `main` branch of [dragoon/experiments](https://github.com/dragoon/experiments) automatically.

| Pages setting | Value |
| --- | --- |
| Project | `experiments` |
| Production branch | `main` |
| Framework preset | None |
| Build command | Empty |
| Build output directory | Repository root |
| Pages origin | `https://experiments-6ul.pages.dev` |

The `prokofyev-experiments` Cloudflare Worker serves the gallery under `prokofyev.ch/experiments/`. The route `prokofyev.ch/experiments*` is configured on the `prokofyev.ch` zone.

The Worker maps individual public URLs such as `/experiments/guitar-strings/` to the corresponding folders at the Pages origin, rewrites gallery and back links, and permanently redirects previous double-prefix URLs to the clean paths. The public `workers.dev` URL and preview URLs are disabled.

The same Worker serves `/analytics/script.js` and `/analytics/event` for both Experiments and the Ghost blog. Set `PLAUSIBLE_ORIGIN` in the Worker's Cloudflare settings. The blog loads `/analytics/script.js` from Ghost's site header code injection.

GitHub Pages publishing is disabled. The old `notes.prokofyev.ch` hostname is a redirect-only Cloudflare DNS record with a permanent redirect to `https://prokofyev.ch/`.

## Updating the routing Worker

The Worker source is [cloudflare/worker.mjs](cloudflare/worker.mjs) and its Wrangler configuration is [cloudflare/wrangler.jsonc](cloudflare/wrangler.jsonc). The configuration is in a subdirectory so the automatic Pages deployment continues to publish the repository as static files.

Gallery and experiment changes deploy automatically from GitHub. Worker code changes require a separate deployment. To validate the Worker locally before deploying, use Wrangler:

```sh
npx wrangler@latest deploy --config cloudflare/wrangler.jsonc --dry-run
```

To deploy the Worker to Cloudflare, authenticate with the account that owns `prokofyev.ch` and run:

```sh
npx wrangler@latest deploy --config cloudflare/wrangler.jsonc
```
