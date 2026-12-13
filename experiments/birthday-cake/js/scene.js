import * as THREE from "three";
import { PALETTES } from "./config.js";
import { svgNode } from "./renderer.js";
import { cakeLayout, createCandles, createIngredients, createStand, createTier } from "./pastry.js";

function flameLayer(svg) {
  const stops = (colors) =>
    colors.map(([offset, color, alpha = 1]) => svgNode("stop", { offset, "stop-color": color, "stop-opacity": alpha }));
  const defs = svgNode("defs", {}, [
    svgNode(
      "radialGradient",
      { id: "warmth" },
      stops([
        [0, "#fffbd4", 1],
        [0.23, "#ffca58", 0.55],
        [0.52, "#ff9020", 0.22],
        [1, "#ff871c", 0]
      ])
    ),
    svgNode(
      "linearGradient",
      { id: "fire", x2: 0, y2: 1 },
      stops([
        [0, "#ffc13f"],
        [0.45, "#fff9aa"],
        [0.85, "#ffba28"],
        [1, "#ff8619"]
      ])
    )
  ]);
  const flames = svgNode("g", { id: "cake-candles" });
  const effects = svgNode("g", { id: "cake-effects" });
  svg.replaceChildren(svg.querySelector("title"), svg.querySelector("desc"), defs, flames, effects);
  return function sync(points, scale) {
    if (flames.children.length !== points.length) {
      flames.replaceChildren(
        ...points.map((_, i) =>
          svgNode("g", { class: "candle" }, [
            svgNode("circle", {
              cy: -14,
              r: 46,
              opacity: points.length > 6 ? 0.47 : 0.85,
              fill: "url(#warmth)",
              class: "flame-glow"
            }),
            svgNode("g", { class: "flame", style: `--flicker-delay:${i * -207}ms` }, [
              svgNode("path", { fill: "url(#fire)", d: "M0 0C-13 -4 -5 -19 1 -30C1 -19 14 -4 0 0Z" }),
              svgNode("path", { fill: "#ffffed", d: "M0 -1C-8 -6 -2 -16 0 -21C0 -14 9 -5 0 -1Z" })
            ])
          ])
        )
      );
    }
    points.forEach(({ x, y }, i) =>
      flames.children[i].setAttribute(
        "transform",
        `translate(${x} ${y}) scale(${scale * (points.length > 6 ? 0.79 : 1)})`
      )
    );
  };
}

export function createScene(stage, svg) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) throw new Error("WebGL 2 unavailable");
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(17, 1, 1, 60);
  const model = new THREE.Group();
  const ingredients = createIngredients();
  const shared = new Set([...Object.values(ingredients.shapes), ...Object.values(ingredients.mats)]);
  const sunlight = new THREE.DirectionalLight(0xffedd6, 2.04);
  sunlight.position.set(-5.5, 8, 4);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(1536, 1536);
  Object.assign(sunlight.shadow.camera, { left: -4, right: 4, top: 6.5, bottom: -3, near: 0.5, far: 20 });
  sunlight.shadow.camera.updateProjectionMatrix();
  sunlight.shadow.bias = -0.00021;
  sunlight.shadow.normalBias = 0.009;
  sunlight.shadow.radius = 2;
  const rim = new THREE.DirectionalLight(0xffddb6, 1.76);
  rim.position.set(2, 4, -5);
  const ambient = new THREE.HemisphereLight(0xfff6f8, 0xffc2bd, 1.46);
  const candlelight = new THREE.PointLight(0xff9b2a, 0, 3.5);
  scene.add(model, createStand(ingredients), sunlight, rim, ambient, candlelight);

  const syncFlames = flameLayer(svg);
  let config,
    layers = [],
    candles,
    wicks = [];
  let width, height, pendingDraw;
  function drawFrame() {
    pendingDraw = null;
    renderer.render(scene, camera);
  }

  function draw(immediate = false) {
    if (!candles || !width || !height) return;
    model.updateMatrixWorld();
    camera.updateMatrixWorld();
    // Collapse rapid slider and pointer changes into a single GPU render.
    if (immediate) {
      cancelAnimationFrame(pendingDraw);
      drawFrame();
    } else if (!pendingDraw) {
      pendingDraw = requestAnimationFrame(drawFrame);
    }
    // Align the SVG flame animation with the perspective-projected wicks.
    const unit = Math.max(760 / width, 680 / height);
    wicks = candles.tips.map((point) => {
      const p = point.clone().applyMatrix4(candles.group.matrixWorld).project(camera);
      return { x: 380 + (p.x * width * unit) / 2, y: 340 - (p.y * height * unit) / 2, height: 0 };
    });
    syncFlames(wicks, (unit * height) / (camera.userData.span * 110));
    svg.querySelector("#cake-candles").style.opacity = candles.group.scale.y;
  }

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (!config || !width || !height) return;
    const density = Math.min(2.3, Math.max(1.4, devicePixelRatio), 1900 / Math.max(width, height));
    if (renderer.getPixelRatio() !== density) renderer.setPixelRatio(density);
    if (canvas.width !== Math.floor(width * density) || canvas.height !== Math.floor(height * density))
      renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const span = Math.max([5.5, 6.21, 7.21][config.tiers - 1], 6.37 / camera.aspect);
    const center = [2.21, 2.66, 3.04][config.tiers - 1];
    const distance = span / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.userData.span = span;
    camera.position.set(0, center + distance * Math.sin(0.24), distance * Math.cos(0.24));
    camera.lookAt(0, center, 0);
    camera.updateProjectionMatrix();
    draw();
  }

  function remove(part) {
    if (!part) return;
    model.remove(part);
    part.traverse((child) => {
      if (child.isInstancedMesh) child.dispose();
      if (child.geometry && !shared.has(child.geometry)) child.geometry.dispose();
      if (child.material && !shared.has(child.material)) child.material.dispose();
    });
  }

  function render(next, lit) {
    const layout = cakeLayout(next.tiers);
    const palette = PALETTES.find((p) => p.id === next.palette);
    const rebuild = ["tiers", "icing", "topping", "palette", "seed"].some((key) => config?.[key] !== next[key]);
    const moveCandles = config?.tiers !== next.tiers || config?.candles !== next.candles;
    if (rebuild) {
      layers.forEach(remove);
      layers = layout.map((tier) => createTier(tier, next, palette, ingredients));
      model.add(...layers);
    }
    if (moveCandles) {
      remove(candles?.group);
      candles = createCandles(layout.at(-1), next.candles, ingredients);
      model.add(candles.group);
    }
    const lightChanged = svg.dataset.lit !== String(lit);
    candlelight.position.y = candles.group.position.y + 0.96;
    candlelight.intensity = lit ? 0.5 + next.candles * 0.16 : 0;
    svg.dataset.lit = String(lit);
    svg.querySelector("desc").textContent =
      `${layers.length}-tier ${palette.name} cake with ${next.icing} icing, ${next.topping === "none" ? "no toppings" : next.topping} and ${next.candles} ${lit ? "lit" : "unlit"} candles.`;
    const resizeNeeded = next.tiers !== config?.tiers;
    if (config?.seed !== next.seed) model.rotation.y = 0;
    config = { ...next };
    if (resizeNeeded) resize();
    else if (moveCandles || rebuild || lightChanged) draw();
  }

  let frame,
    elapsed = 0,
    last = 0,
    paused = false,
    reduced = false;
  function animate(now) {
    if (last) elapsed += now - last;
    last = now;
    let complete = true;
    let base = layers[0].position.y;
    const rise = cakeLayout(config.tiers)[0].height;
    [...layers, candles.group].forEach((part, i) => {
      const progress = THREE.MathUtils.clamp((elapsed - i * 115) / 425, 0, 1);
      part.scale.y = Math.max(0.001, 1 - (1 - progress) ** 3);
      part.position.y = base;
      base += rise * part.scale.y;
      part.visible = progress > 0;
      if (progress < 1) complete = false;
    });
    draw(true);
    frame = complete ? null : requestAnimationFrame(animate);
  }
  function cancel() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = null;
    elapsed = last = 0;
    const layout = cakeLayout(config.tiers);
    for (const [i, layer] of layers.entries()) layer.position.y = layout[i].base;
    candles.group.position.y = layout.at(-1).base + layout.at(-1).height;
    for (const part of model.children) {
      part.visible = true;
      part.scale.y = 1;
    }
    draw();
  }
  function assemble() {
    if (paused || reduced) return;
    elapsed = last = 0;
    cancelAnimationFrame(pendingDraw);
    pendingDraw = null;
    frame = requestAnimationFrame(animate);
  }
  function setMotion(stop, reduce) {
    paused = stop;
    reduced = reduce;
    if (reduced) cancel();
    else if (frame) {
      cancelAnimationFrame(frame);
      last = 0;
      if (!paused) frame = requestAnimationFrame(animate);
    }
  }

  let anchor;
  function rotate(angle) {
    model.rotation.y = angle;
    draw();
  }
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "Rotate cake by dragging or using the left and right arrow keys");
  canvas.title = "Drag to rotate";
  canvas.onpointerdown = (event) => {
    if (!event.isPrimary) return;
    canvas.setPointerCapture(event.pointerId);
    anchor = { angle: model.rotation.y, x: event.clientX };
  };
  canvas.onpointermove = (event) => {
    if (anchor && canvas.hasPointerCapture(event.pointerId))
      rotate(anchor.angle + ((event.clientX - anchor.x) * 5) / width);
  };
  canvas.onlostpointercapture = () => {
    anchor = null;
  };
  canvas.onkeydown = (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      rotate(model.rotation.y + (event.key === "ArrowLeft" ? -0.18 : 0.18));
    }
  };
  canvas.addEventListener("webglcontextrestored", () => draw());
  stage.prepend(canvas);
  new ResizeObserver(resize).observe(stage);
  return { render, assemble, cancel, setMotion, wicks: () => wicks };
}
