# Lighthouse Simulator technologies

The simulator runs in the browser using **Three.js, WebGL 2 and custom GLSL shaders**. The coast and tower get their shape from flat-shaded geometry. Weather changes the light, surface finish, water and air while preserving the original facets.

## Run locally

From the repository root, run `python3 -m http.server 8000` and open [Lighthouse Simulator](http://localhost:8000/experiments/lighthouse-simulator/). The browser loads Three.js from jsDelivr. There is no build step or application backend.

## Browser and rendering stack

| Technology | How we use it |
| --- | --- |
| HTML5, CSS and inline SVG | [HTML](index.html) holds the canvas, controls, icons and WebGL fallback. [CSS](css/styles.css) adapts the layout to the viewport. |
| JavaScript ES modules | An import map in [index.html](index.html) pins Three.js and its add-ons to **r169** (`0.169.0`). [main.js](js/main.js) assembles the scene and runs the animation loop. |
| Three.js and WebGL 2 | [scene.js](js/scene.js) creates the antialiased renderer, scene and perspective camera. It caps the pixel ratio at 2 and the drawing buffer at about 3.6 million pixels. |
| OrbitControls | Damped camera movement supports interactive orbit alongside the drift and fixed views. [controls.js](js/controls.js) handles the camera, presets, sliders and pause button. |
| GLSL | `ShaderMaterial` runs custom vertex and fragment shaders for the sky, ocean, beam and weather. `onBeforeCompile` extends built-in Three.js materials with surface effects and fog. |
| Canvas 2D and `CanvasTexture` | Offscreen canvases generate the shoreline mask and soft radial gradients for lamp halos, lens flares and smoke sprites. |

Each `requestAnimationFrame` tick updates the camera, weather and beacon, renders the fog volume when enabled, then draws the scene. Pause freezes simulation time while allowing camera movement. With `prefers-reduced-motion`, the scene starts with a fixed camera and slower beacon, switches weather immediately and skips lightning.

## Geometry and movement

- [geometry.js](js/geometry.js) combines transformed primitives into static `BufferGeometry` batches by material. Vertex colors and dry roughness distinguish surfaces within a batch. Splitting large triangles inside each original face adds samples for shading while keeping edges sharp.
- [coast.js](js/coast.js) builds the island, rocks, vegetation, cottage and pier. Seeded randomness keeps the scenery repeatable. In `landing()`, a level wooden approach clears the cliff before seven steps descend to the pier. The supports and rope posts follow the same layout.
- [lighthouseFactory.js](js/lighthouseFactory.js) builds the Round stone, Red & white and Modern concrete towers from [config.js](js/config.js). Changing towers replaces the geometry, positions the lantern and refreshes shadows and ambient occlusion.
- [wildlife.js](js/wildlife.js) animates gulls along flight paths and moves their wing vertices for each flap.

## Procedural noise, sky and water

| Technique | Where it appears |
| --- | --- |
| Hash, value noise and fractal Brownian motion (fBm) | [seaSky.js](js/seaSky.js) uses a hash for stars and interpolates hashed values into smooth 2D noise. Four scales of noise form two moving cloud layers. |
| Shared 3D noise | [environment.js](js/environment.js) generates a seeded, repeating 32³ `Data3DTexture`. Wind moves the sampling positions for fog and beams. Surface shaders sample fixed world positions so the grain stays attached to the rocks and walls. |
| Wave displacement and analytical normals | The ocean vertex shader combines directional sine waves and adds steeper storm waves. Calculating the wave slopes gives the water its changing normals. The mesh has more detail near the island. |
| Fresnel reflections | Water reflects more sky at grazing angles. The shader uses the view direction, wave slopes and light positions to draw broken reflections of the sun, beacon and pier lamps. These are stylized approximations. |
| Foam and whitecaps | The coast generates a mask from rock footprints. The water shader combines it with ripples and wave height for shoreline foam, then adds whitecaps on high crests as swell increases. |

## Surface finish, lighting and shadows

**Physically based rendering (PBR).** [surfaces.js](js/surfaces.js) extends the Three.js `MeshStandardMaterial` for the nearby coast and tower. Distant headlands use simpler Lambert shading. Unlit `MeshBasicMaterial` keeps the lamp core bright.

**Procedural roughness and wetness.** Each vertex carries a `dryRoughness` value. The fragment shader varies it with two scales of 3D noise, stretched vertically to suggest runoff. Rain wets exposed faces and swell raises the spray line. Wet stone and wood darken and catch sharper sky highlights. Foliage stays matte. Snow whitens upward-facing facets and suppresses wet gloss. The shader preserves the flat face normals.

**Direct light and shadow maps.** A directional sun casts shadows using a 1536 × 1536 map with soft percentage-closer filtering (`PCFSoftShadowMap`). The static shadow map refreshes when the tower changes. A hemisphere light supplies ambient fill, and point lights illuminate the lantern, cottage and pier.

**Baked vertex ambient occlusion (AO).** [occlusion.js](js/occlusion.js) puts the nearby terrain and tower triangles into a shared voxel grid on the CPU. At each vertex it tests short rays up to 0.9 scene units, weighting directions by how closely they align with the surface normal. The bake stores one byte per vertex as `skyVisibility`. The surface shader uses it to darken indirect diffuse light in crevices, leaving direct light and wet highlights intact. The bake runs at scene creation and on tower changes.

## Volumetric beams and fog

**Beam ray marching.** [lightRig.js](js/lightRig.js) finds where each viewing ray crosses the tapered beam and takes **eight samples** along that segment. Wind-blown 3D noise varies the brightness through the shaft. In volumetric mode the beam also samples the local fog density and estimates how much light reaches the camera from the segment midpoint.

**Beacon optics.** Rings around the lamp suggest a Fresnel lens. Additive blending, a halo and a view-dependent streak create the flare. Warm Fresnel and Cool haze vary the beam color, spread and sweep speed. Double sweep adds a second beam facing the opposite direction.

**Volumetric fog** is the default. [volumeFog.js](js/volumeFog.js) divides the camera view into 32 depth slices covering 56 scene units. It packs them into an 8 × 4 grid of tiles in a 2D texture. Each slice is rendered at reduced resolution, up to 192 pixels along its longest side.

1. The first GPU pass samples mist twice per cell. Height, wind and noise shape the banks. Sky light, nearby lamps and lightning color the scattered light.
2. The second pass integrates the slices from front to back, storing accumulated light and the fraction of background light that still gets through.
3. Each visible fragment looks up the result at its own screen position and depth. This keeps the tower silhouette sharp and lets more mist obscure objects farther away.

The passes use half-float render targets when available and 8-bit targets otherwise. **Simple** mode skips both passes and uses animated transparent planes from [weather.js](js/weather.js). The beam still samples noise. Three.js distance fog and the ocean’s horizon haze handle the far background.

## Weather presets

[environment.js](js/environment.js) blends preset values into shared shader uniforms. The percentages below are starting positions for the **Fog** slider. Actual opacity also depends on local mist density and distance from the camera.

| Preset | Default fog | Main visual cues |
| --- | ---: | --- |
| Sunset | 32% | Warm directional light and golden reflections |
| Night | 22% | Stars, cool fill and a bright beacon |
| Sea Fog | 96% | Dense low mist, soft lighting and gentle swell |
| Rain | 58% | Rain streaks, darkened surfaces and wet glints |
| Storm | 40% | Strong swell, driving rain and lightning, with enough visibility to see the coast |
| Snow | 62% | Falling flakes and pale, matte upper surfaces |

[weather.js](js/weather.js) uses GPU instancing to animate rain and snow from a shared quad and per-particle seeds. Branching line segments form lightning bolts. A shared flash value lights the sky, sea, fog and terrain together.

## Ambient sound

The speaker button enables sound. The **Volume** slider in Scene controls adjusts the mix. Pausing or hiding the page suspends playback.

[ambience.js](js/ambience.js) loads the [audio clips](audio/) on demand and decodes them with the Web Audio API. The clips were generated with Sound, trimmed and levelled for this scene. Surf, wind, rain and breakers loop with crossfaded seams. The wash rises and falls with the simulated swell at the pier and the nearby rocks. As the camera pulls back, the surf gets quieter and loses its sharp high frequencies. Wind, rain and breakers follow the weather presets. The camera direction determines the stereo placement of gull calls, pier creaks, the distant foghorn and thunder. Each lightning flash cues a delayed rumble.

## Techniques discussed but not used

- **Authored roughness maps and normal maps** are absent. The surface shader computes roughness procedurally, and the ocean derives normals from wave slopes.
- **Screen-space ambient occlusion (SSAO), ground-truth ambient occlusion (GTAO) and a separate contact-shadow pass** are alternatives to the current combination of baked vertex AO and sun shadows. The current bake needs no per-frame AO pass.

## Development and delivery

For before-and-after comparisons, Node.js and Playwright drive Chromium with matched camera positions, presets and simulation times. FFmpeg encodes the frames as H.264 video and ffprobe checks the output. These are development tools outside the simulator runtime.

Cloudflare Pages hosts the static gallery and a Cloudflare Worker serves it under the public experiments route. See the [repository README](../../README.md) for publishing details.
