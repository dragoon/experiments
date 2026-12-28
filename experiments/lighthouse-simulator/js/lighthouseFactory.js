import * as THREE from "three";
import { weatheredMaterial } from "./surfaces.js?v=29";
import { GROUND } from "./config.js?v=28";
import { builder, seededRandom } from "./geometry.js?v=29";

export function createLighthouse(preset, uniforms) {
  const group = new THREE.Group();
  group.position.y = GROUND;
  const stone = builder(preset.roughness), lit = builder();
  const { height: h, baseRadius: base, topRadius: top, galleryRadius: deck } = preset;
  const iron = 0x24232c;
  const sides = preset.angular ? 8 : 24;
  const radius = y => THREE.MathUtils.lerp(base, top, y / h);
  function ring(color, y, height, r, lower = r, n = sides) {
    stone.add(new THREE.CylinderGeometry(r, lower, height, n, Math.ceil(height / 0.32)), color, 0, y, 0);
  }
  ring(preset.bodyColor, h / 2, h, top, base);
  ring(0x60565a, 0.18, 0.36, base + 0.2, base + 0.32);
  ring(preset.bodyAccent, 0.44, 0.19, base + 0.07, base + 0.2);
  for (const band of preset.bands) {
    ring(band.color, band.y, band.height, radius(band.y + band.height / 2) + 0.012,
      radius(band.y - band.height / 2) + 0.012);
  }
  // Scattered patches of exposed masonry.
  const random = seededRandom(731);
  for (let i = 0; i < (preset.angular ? 0 : 180); i++) {
    const angle = (Math.floor(random() * sides) + 0.5) * Math.PI * 2 / sides;
    const y = Math.floor(random() * (h - 0.6) * 11) / 11 + 0.52;
    if (preset.bands.some(b => Math.abs(b.y - y) < b.height / 2 + 0.04)) continue;
    const r = radius(y) * Math.cos(Math.PI / sides);
    const color = new THREE.Color(preset.bodyColor).multiplyScalar(0.72 + random() * 0.35);
    stone.box(color, Math.sin(angle) * r, y, Math.cos(angle) * r, 0.09 + random() * 0.12, 0.075, 0.012, angle);
  }

  for (let i = -1; i < preset.windows * 2; i++) {
    const door = i === -1;
    const level = i % preset.windows;
    const y = door ? 0.84 : 1.38 + level * ((h - 2.61) / (preset.windows - 1));
    const a = door ? 0.72 : (level % 2 ? 0.62 : -0.12) + (i >= preset.windows ? Math.PI : 0);
    const w = door ? 0.66 : 0.32, ht = door ? 1.5 : 0.61;
    function detail(batch, color, dy, width, height, offset, depth) {
      const r = radius(y + dy) + offset;
      batch.box(color, Math.sin(a) * r, y + dy, Math.cos(a) * r, width, height, depth, a);
    }
    if (door) detail(stone, 0x49414a, -0.59, w + 0.26, 0.43, 0.3, 0.6);
    detail(stone, iron, 0, w + 0.11, ht + 0.1, 0.008, 0.13);
    detail(stone, preset.bodyAccent, -ht / 2 - 0.055, w + 0.23, 0.1, 0.06, 0.22);
    detail(stone, preset.trimColor, ht / 2 + 0.06, w + 0.18, 0.09, 0.05, 0.16);
    detail(lit, preset.windowColor, door ? 0.33 : 0, w - 0.05, door ? 0.42 : ht - 0.07, 0.077, 0.03);
    detail(stone, iron, door ? 0.33 : 0, 0.036, door ? 0.43 : ht, 0.1, 0.04);
    if (!door) detail(stone, iron, 0.07, w, 0.036, 0.1, 0.04);
  }
  stone.setRoughness(0.55); // Painted gallery, railings and roof.
  ring(preset.trimColor, h - 0.42, 0.09, top + 0.13);
  ring(preset.bodyAccent, h - 0.2, 0.38, deck - 0.08, top + 0.05);
  ring(iron, h + 0.05, 0.16, deck + 0.1);
  ring(preset.roofColor, h + 0.15, 0.06, deck + 0.11);
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, b = a + Math.PI / 8;
    const at = (angle, y) => [Math.sin(angle) * deck, h + y, Math.cos(angle) * deck];
    stone.rod(iron, at(a, 0.15), at(a, 0.78), 0.026);
    for (const y of [0.44, 0.78]) stone.rod(iron, at(a, y), at(b, y), 0.024);
    if (i % 2 === 0) stone.box(iron, Math.sin(a) * 0.76, h + 0.91, Math.cos(a) * 0.76, 0.065, 1.12, 0.07, a);
  }
  ring(iron, h + 0.33, 0.32, 0.79);
  ring(iron, h + 1.42, 0.12, 0.92);
  ring(preset.roofColor, h + 1.79, 0.64, 0.16, 0.97, 16);
  ring(iron, h + 2.16, 0.2, 0.13);
  ring(iron, h + 2.53, 0.66, 0.018, 0.04);
  ring(0xc38b45, h + 2.87, 0.08, 0.055);
  const body = stone.mesh(weatheredMaterial(uniforms));
  group.add(body, lit.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })));
  return { group, body, lanternPosition: new THREE.Vector3(0, GROUND + h + 0.91, 0) };
}

export function disposeObject(object) {
  object.traverse(child => {
    if (!child.isSprite) child.geometry?.dispose();
    child.material?.map?.dispose();
    child.material?.dispose();
  });
}
