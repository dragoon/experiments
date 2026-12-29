import * as THREE from "three";
import { weatheredMaterial } from "./surfaces.js?v=29";
import { GROUND } from "./config.js?v=28";
import { builder, glow, seededRandom } from "./geometry.js?v=29";

const wood = 0x573a32, iron = 0x241f26, amber = 0xffcb70;

function cottage(solid, lights) {
  const x = -2.95, z = 0.22;
  const box = (color, dx, y, dz, ...args) => solid.box(color, x + dx, GROUND + y, z + dz, ...args);
  box(0x675959, 0, 0.09, 0, 2.75, 0.31, 2.16);
  box(0xd9ad82, 0, 0.86, 0, 2.62, 1.37, 2);
  for (const side of [-1, 1]) {
    const a = side * 0.64;
    box(0x8f3022, side * 0.73, 2, 0, 1.92, 0.15, 2.45, 0, -a);
    for (let i = 0; i < 13; i++) box(0x59222a, side * 0.76, 2.064, -1.19 + i * 0.2, 1.94, 0.036, 0.035, 0, -a);
    box(wood, side * 1.27, 0.81, 1.01, 0.11, 1.46, 0.08);
    for (const offset of [-0.51, 0.51]) {
      box(wood, 1.32 * side, 0.88, offset, 0.06, 0.73, 0.56);
      lights.box(amber, x + 1.36 * side, GROUND + 0.88, z + offset, 0.04, 0.56, 0.41);
      box(wood, 1.39 * side, 0.88, offset, 0.045, 0.58, 0.04);
    }
  }
  // Timber gable, fascia and chimney.
  for (let i = 0; i < 10; i++) box(0xac714b, 0, 1.55 + i * 0.09, 0, 2.51 - i * 0.245, 0.092, 1.99);
  box(wood, 0, 1.48, 1.04, 2.75, 0.12, 0.1);
  box(0x613c34, 0.78, 2.28, -0.38, 0.32, 1.4, 0.41);
  box(iron, 0.78, 2.98, -0.38, 0.41, 0.14, 0.49);
  box(0x3b2927, 0, 0.83, 1.02, 0.63, 1.32, 0.09);
  box(wood, 0, 0.14, 1.15, 0.81, 0.25, 0.49);
  for (const dx of [-0.79, 0, 0.79]) {
    const y = dx ? 0.87 : 1.08, w = dx ? 0.44 : 0.28, h = dx ? 0.57 : 0.37;
    box(iron, dx, y, 1.06, w + 0.12, h + 0.13, 0.08);
    lights.box(amber, x + dx, GROUND + y, z + 1.115, w, h, 0.025);
    box(wood, dx, y, 1.14, 0.037, h, 0.03);
    box(wood, dx, y, 1.14, w, 0.041, 0.03);
  }
}

function landing(solid, lights, scene) {
  function lamp(x, y, z) {
    solid.box(iron, x, y, z, 0.07, 1.12, 0.07);
    solid.box(iron, x, y + 0.72, z, 0.29, 0.09, 0.29);
    lights.box(amber, x, y + 0.56, z, 0.18, 0.25, 0.18);
    const flare = glow(0xff962e, 1.9, 0.78);
    flare.position.set(x, y + 0.56, z + 0.13);
    scene.add(flare);
    const light = new THREE.PointLight(0xff963d, 1.65, 2.7);
    light.position.set(x, y + 0.48, z + 0.1);
    scene.add(light);
  }
  // Carry the walkway over the turf to the cliff lip before descending.
  // Both landings meet the stair flight at a full board edge.
  const xCenter = -3, doorstep = 1.615, lip = 3.75;
  const pierZ = 6.21, pierDepth = 1.2, pierStart = pierZ - pierDepth / 2;
  const thickness = 0.16, upper = GROUND + thickness, lower = 0.75;
  const treads = 7, run = (pierStart - lip) / treads, rise = (upper - lower) / (treads + 1);
  function boards(start, length, count, top, drop = 0) {
    const pitch = length / count;
    for (let i = 0; i < count; i++) {
      solid.box(i % 3 ? 0x815440 : 0x946747, xCenter, top - i * drop - thickness / 2,
        start + (i + 0.5) * pitch, 1.22, thickness, pitch - 0.01);
    }
  }
  boards(doorstep, lip - doorstep, 8, upper);
  boards(lip, pierStart - lip, treads, upper - rise, rise);
  boards(pierStart, pierDepth, 5, lower);

  // The landing joists run out to a crossbeam above the sloping stringers.
  solid.box(wood, xCenter, GROUND - 0.1, lip - 0.09, 1.2, 0.2, 0.18);
  const slope = new THREE.Euler(Math.atan2(rise, run), 0, 0);
  const stringer = new THREE.BoxGeometry(0.14, 0.18, treads * Math.hypot(run, rise) + 0.16);
  for (const x of [xCenter - 0.44, xCenter + 0.44]) {
    solid.box(wood, x, GROUND - 0.08, lip - 0.72, 0.14, 0.16, 1.08);
    solid.box(wood, x, 0.45, lip - 0.09, 0.14, 2.3, 0.14);
    solid.add(stringer, wood, x, (upper - rise + lower) / 2 - thickness - 0.09,
      (lip + pierStart) / 2, 1, 1, 1, slope);
    solid.box(wood, x, lower - thickness - 0.1, pierZ, 0.14, 0.2, pierDepth);
  }
  for (let i = 0; i <= 18; i++) {
    solid.box(i % 2 ? 0x815440 : 0x96674e, -3.74 - i * 0.24, lower - thickness / 2, pierZ, 0.229, thickness, pierDepth);
  }
  for (const z of [5.79, 6.64]) {
    solid.box(wood, -5.2, 0.49, z, 5.84, 0.2, 0.15);
    for (const x of [-8, -6.1, -4.3, -2.58]) {
      solid.rod(wood, [x, -0.7, z], [x, 1.18, z], 0.105, 8);
      solid.rod(0xaa8764, [x, 0.9, z], [x, 1.04, z], 0.116, 8);
    }
  }
  lamp(-8, 1.43, 5.79);
  lamp(-2.58, 1.43, 6.64);
  lamp(-3.53, upper + 0.56, 2.08);
  // Anchor the rope to the upper landing and the first, middle and last treads.
  for (const x of [xCenter - 0.55, xCenter + 0.55]) {
    let prev;
    for (const i of [0, 1, 4, treads]) {
      const z = i === 0 ? 2.44 : lip + (i - 0.5) * run;
      const y = upper - i * rise;
      solid.box(wood, x, y + 0.31, z, 0.09, 0.94, 0.09);
      const end = [x, y + 0.72, z];
      if (prev) {
        const mid = [x, (prev[1] + end[1]) / 2 - 0.1, (prev[2] + z) / 2];
        solid.rod(wood, prev, mid, 0.027);
        solid.rod(wood, mid, end, 0.027);
      }
      prev = end;
    }
  }
}

export function createCoast(scene, uniforms) {
  const random = seededRandom(81);
  const solid = builder(0.9), lights = builder(), far = builder();
  const shore = document.createElement("canvas");
  shore.width = shore.height = 512;
  const ctx = shore.getContext("2d");
  ctx.scale(16, 16);
  ctx.translate(16, 16);
  // Paint a waterline mask from the same footprints used for the rocks.
  function footprint(x, z, rx, rz, rotation) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(-rotation);
    ctx.scale(rx, rz);
    const ramp = ctx.createRadialGradient(0, 0, 0.56, 0, 0, 1.85);
    ramp.addColorStop(0, "white");
    ramp.addColorStop(1, "transparent");
    ctx.fillStyle = ramp;
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
  }
  function pine(batch, x, y, z, h, tint) {
    batch.rod(wood, [x, y - 0.2, z], [x, y + h * 0.77, z], h * 0.026, 5);
    for (let j = 0; j < 4; j++) {
      const width = h * (0.185 - j * 0.026);
      const crown = new THREE.ConeGeometry(width, h * 0.45, 10);
      // Stagger the bough tips on the close trees.
      if (batch === solid) {
        const pos = crown.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          if (pos.getY(i) > 0) continue;
          const lobe = Math.cos(5 * Math.atan2(pos.getX(i), pos.getZ(i)));
          pos.setXYZ(i, pos.getX(i)*(1+lobe*.23), pos.getY(i)-lobe*.039*h, pos.getZ(i)*(1+lobe*.23));
        }
      }
      const shade = new THREE.Color(tint).multiplyScalar(0.69 + j * 0.22);
      batch.add(crown, shade, x + j * h * 0.011, y + h * (0.397 + j * 0.142), z, 1, 1, 1,
        new THREE.Euler(0, random() * 6, -0.09));
    }
  }

  const rock = new THREE.DodecahedronGeometry(1, 0);
  const slate = [0x544953, 0x4a4450, 0x665861, 0x3a3845, 0x726266];
  function crag(x, z, radius, h, y, yaw) {
    const depth = radius * (0.56 + random() * 0.42);
    solid.add(rock, slate[Math.floor(random() * slate.length)], x, y, z, radius, h, depth,
      new THREE.Euler(random() * 0.56, yaw, random() * 0.6 - 0.3, "YXZ"));
    footprint(x, z, radius, depth, yaw);
  }
  solid.add(new THREE.CylinderGeometry(5.33, 6.32, 2.4, 17), 0x544755, 0, 0.54, 0, 1, 1, 0.72);
  solid.setRoughness(1); // Matte turf and foliage.
  solid.add(new THREE.CylinderGeometry(5.1, 5.61, 0.31, 17), 0x747039, 0, GROUND - 0.155, 0, 1, 1, 0.72);
  solid.setRoughness(0.9);
  footprint(0, 0, 5.6, 4, 0);
  for (let i = 0; i < 68; i++) {
    const a = i * 2.4;
    const r = 5.1 + random() * 1.47;
    const x = r * Math.cos(a), z = r * Math.sin(a) * 0.72;
    if (Math.abs(x + 3) < 1.17 && z > 1) continue;
    crag(x, z, 0.64 + random() * 1.35, 0.55 + (6.6 - r) * 0.87, 0.15, 0.3 + random() * 0.6);
  }
  for (const [cx, cz, size] of [[7, 4, 1.4], [-8, 1, 1.3], [3, 6, 0.95], [10, -3, 2.4], [-12, -4, 1.7], [-11, 8, 1.2], [8, 9, 0.8]]) {
    for (let i = 0; i < 10; i++) {
      const s = size * (1 - i / 12);
      crag(cx + (random() - 0.5) * 4, cz + random() * 1.5, s, s * (0.32 + random() * 0.61), -0.13, random() * 0.6);
    }
  }
  solid.setRoughness(1);
  for (const [x, z, h] of [[2.1,-1,3.6],[2.98,-1.6,5.04],[3.92,-0.7,3.55],[4.56,0.15,2.61],
    [3.1,0.67,2.37],[1.9,1,1.84],[-4.52,-0.83,2.9],[-3.2,-1.9,3.6],[-1.55,-2,2.58],[-4.6,0.5,1.8]]) {
    pine(solid, x, GROUND - 0.1, z, h, random() < 0.5 ? 0x2d5953 : 0x203e42);
  }
  for (let i = 0; i < 460; i++) {
    const x = random() * 10 - 5, z = random() * 7 - 3.5;
    if (x * x + z * z * 1.96 > 25 || x * x + z * z < 3 || (x < -1.5 && z < 1.5) || Math.abs(x + 3) < 0.75) continue;
    solid.add(new THREE.ConeGeometry(0.045 + random() * 0.065, 0.16 + random() * 0.36, 4),
      random() < 0.7 ? 0x8e883e : 0xb39c52, x, GROUND + 0.07, z, 1, 1, 1, new THREE.Euler(0, 0, -random() * 0.7));
  }
  solid.setRoughness(0.9);
  // Smaller outcrops break up the turf line below the tower.
  for (let i = 0; i < 45; i++) {
    const a = i * 2.4;
    const x = 5.04 * Math.cos(a), z = 3.58 * Math.sin(a);
    if (Math.abs(x + 3) < 1 && z > 1) continue;
    const size = 0.28 + random() * 0.52;
    solid.add(rock, slate[i % slate.length], x, 1.43, z, size, size*.8, size*.76,
      new THREE.Euler(random(), a, 0.3));
  }
  solid.setRoughness(0.72);
  cottage(solid, lights);
  solid.setRoughness(0.79);
  landing(solid, lights, scene);
  const lamp = new THREE.PointLight(0xff812e, 4, 3.8);
  lamp.position.set(-2.5, 2.74, 1.91);
  const terrain = solid.mesh(weatheredMaterial(uniforms));
  scene.add(terrain, lamp, lights.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })));

  // Receding headlands frame the open channel to the west.
  for (const [x, z, w, h, n] of [[-72,-37,23,13,65],[-46,-32,15,6,65],[-33,-20,9,5,43],
    [15,-42,22,11,85],[14,-21,10,6,68],[19,-7,6,5,35],[-9,-64,14,6,36],[-30,-57,9,5.8,31],[-24,-53,6,3.6,22],
    [52,8,20,8,60],[32,42,13,8,35],[-28,42,20,12,50],[-44,5,11,7,35]]) {
    for (let i = 0; i < n; i++) {
      const t = random() * 2 - 1, px = x + t * w, pz = z + random() * 5;
      const y = (1 - t * t) * h * (0.65 + random() * 0.34) + 0.3;
      far.add(rock, 0x333642, px, -0.5, pz, w * 0.24, y, 3.3, new THREE.Euler(0.1, random(), 0.2));
      pine(far, px, y * 0.78 - 0.65, pz, 0.8 + random() * 2.2, 0x182735);
    }
  }
  const backdrop = far.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  scene.add(backdrop);
  const texture = new THREE.CanvasTexture(shore);
  texture.flipY = false;
  return { shore: texture, terrain };
}
