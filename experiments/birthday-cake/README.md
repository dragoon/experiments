# Birthday Cake Studio

A browser-only 3D cake generator with six palettes, one to three tiers, three icing styles, four topping choices, up to twelve candles, and a birthday message. Drag across the cake or focus it and press the left and right arrow keys to rotate it. Surprise Me keeps the message and creates a fresh, lit cake. Make a Wish extinguishes the candles; Relight Candles restores them.

Serve the repository root over HTTP and open `experiments/birthday-cake/`. The page loads Three.js 0.169.0 from jsDelivr and uses WebGL 2. If either is unavailable, the SVG renderer provides a fixed view with the same customization controls. No build step is required.

## Structure

- `js/config.js`: palettes, deterministic randomization, tier geometry, candle placement.
- `js/pastry.js` builds the stand, frosting, toppings, and candles.
- `js/scene.js` handles rendering, rotation, lighting, assembly, and wick positions.
- `js/renderer.js` provides the SVG fallback.
- `assets/patisserie.webp` is the generated photographic backdrop.
- `js/animation.js`: cancelable assembly, smoke, confetti, and pause behavior.
- `js/main.js`: form controls, candle state, and device motion preference.

The device's reduced-motion preference disables decorative animation. Pause Motion freezes ongoing animations; edits cancel obsolete animations and show the updated cake immediately.

## Checks

From the repository root:

```sh
node --test experiments/birthday-cake/tests/config.test.mjs
```

With the cake page loaded, run in the browser console:

```js
await (await import('./tests/browser-checks.js')).runBrowserChecks()
```

The browser check covers all 216 tier/palette/icing/topping combinations at twelve candles, drawing bounds, text safety, candle state, pause behavior, and rapid interaction cleanup. It changes the displayed cake; reload afterward to restore the default.

Also visually review desktop and 320px layouts, keyboard focus, reduced motion, and the gallery link. To check the fallback, block the Three.js request and reload before running the same browser checks.
