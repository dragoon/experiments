import * as THREE from "three";
import { makeTexture, seededRandom } from "./tree.js";
import { box, material, softBox } from "./room-geometry.js";

export const ENTRY = { x: 1.25, width: 1.39, height: 2.68 };
const brass = material(0xb08b51, { metalness: 0.68, roughness: 0.32 });
const cream = material(0xd5c4a6);
const walnut = material(0x65432c);
const china = material(0xf2ddbb, { roughness: 0.24 });

function piece(parent, geometry, surface, x, y, z) {
  const mesh = new THREE.Mesh(geometry, surface);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function wallpaper() {
  return makeTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#59645c";
    ctx.fillRect(0, 0, w, h);
    const random = seededRandom(5131);
    for (let i = 0; i < 10000; i++) {
      ctx.fillStyle = i % 2 ? "rgba(239,219,170,.05)" : "rgba(37,35,31,.08)";
      ctx.fillRect(random() * w, random() * h, 1, 2);
    }
    for (let row = -1; row <= 4; row++) {
      for (let col = -1; col <= 4; col++) {
        ctx.save();
        ctx.translate(col * 64 + (row % 2) * 32, row * 64);
        ctx.strokeStyle = "#737d69";
        ctx.fillStyle = "#6f7965";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 10);
        ctx.quadraticCurveTo(-2, 0, 0, -12);
        ctx.stroke();
        for (const side of [-1, 1]) {
          for (let leaf = 0; leaf < 2; leaf++) {
            ctx.beginPath();
            ctx.ellipse(side * (4 + leaf), 3 - leaf * 7, 2.4, 6, side * 0.76, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }
  });
}

function wovenRunner(parent, width, length, x, z) {
  const map = makeTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = "#833c37";
    ctx.fillRect(0, 0, w, h);
    for (const [inset, color, weight] of [[7, "#baa37b", 4], [15, "#344d48", 7], [25, "#bb9365", 2]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = weight;
      ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
    }
    for (let y = 64; y < h - 36; y += 64) {
      for (const x of [58, 128, 198]) {
        const cy = y + (x === 128 ? 24 : 0);
        for (const [r, color] of [[20, "#ba9464"], [15, "#38554c"], [7, "#c49971"]]) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(x, cy - r); ctx.lineTo(x + r * 0.8, cy);
          ctx.lineTo(x, cy + r); ctx.lineTo(x - r * 0.8, cy);
          ctx.fill();
        }
      }
    }
    ctx.fillStyle = "rgba(220,197,164,.15)";
    for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 0.7);
  });
  const rug = piece(parent, new THREE.PlaneGeometry(width, length), material(0xffffff, { map }), x, 0.009, z);
  rug.rotation.x = -Math.PI / 2;
  rug.receiveShadow = true;
}

function doorPanel(parent, width, height, x, y, z, paint, molding) {
  box(parent, width, height, 0.022, x, y, z, molding);
  box(parent, width - 0.041, height - 0.041, 0.026, x, y, z + 0.009, paint);
}

function handle(parent, x, z) {
  box(parent, 0.054, 0.142, 0.015, x, 0.98, z, brass);
  const knob = piece(parent, new THREE.SphereGeometry(0.033, 12, 10), brass, x, 1.006, z + 0.035);
  knob.scale.z = 0.85;
  box(parent, 0.009, 0.023, 0.004, x, 0.948, z + 0.009, walnut);
}

export function addHall(scene, floorTexture, wallEdge) {
  const hall = new THREE.Group();
  hall.position.set(ENTRY.x, 0, -wallEdge);
  scene.add(hall);
  const half = ENTRY.width / 2, leafHeight = 2.22, depth = 3.45, hallWidth = 3.3;
  const grain = makeTexture(192, 384, (ctx, w, h) => {
    const random = seededRandom(430);
    ctx.fillStyle = "#9b7053";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = random() * w, y = random() * h - h / 2;
      const reach = 80 + random() * h, bow = (random() - 0.5) * 6;
      ctx.strokeStyle = i % 3 ? "rgba(67,39,24,.14)" : "rgba(222,176,124,.23)";
      ctx.lineWidth = 0.4 + random() * 1.3;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + bow, y + reach / 3, x - bow, y + reach * 0.72, x + bow, y + reach);
      ctx.stroke();
    }
  });
  const oak = material(0xffffff, { map: grain, roughness: 0.53 }), darkOak = material(0x583b2a);
  const plaster = material(0xb69b76), hallTrim = material(0x7c634b);
  box(hall, hallWidth, 0.10, depth, 0, -0.051, -depth / 2, material(0xd2ae8a, { map: floorTexture }));
  box(hall, hallWidth, 0.10, depth, 0, 2.92, -depth / 2, cream);
  box(hall, hallWidth, 2.92, 0.11, 0, 1.46, -depth, plaster);
  for (const side of [-1, 1]) {
    box(hall, 0.12, 2.92, depth, side * hallWidth / 2, 1.46, -depth / 2, plaster);
    box(hall, 0.04, 0.14, depth, side * (hallWidth / 2 - 0.07), 0.07, -depth / 2, hallTrim);
    box(hall, 0.13, ENTRY.height + 0.12, 0.17, side * (half + 0.037), ENTRY.height / 2 + 0.06, 0.076, cream);
    box(hall, 0.035, ENTRY.height, 0.19, side * (half - 0.023), ENTRY.height / 2, 0.046, darkOak);
  }
  box(hall, ENTRY.width + 0.22, 0.13, 0.20, 0, ENTRY.height + 0.056, 0.076, cream);
  box(hall, ENTRY.width + 0.30, 0.041, 0.22, 0, ENTRY.height + 0.134, 0.076, oak);
  box(hall, ENTRY.width, 0.022, 0.24, 0, 0.011, 0.042, oak);
  box(hall, ENTRY.width, 0.068, 0.14, 0, leafHeight + 0.048, 0.052, darkOak);
  const glass = new THREE.MeshStandardMaterial({color:0xd7be87, roughness:0.26, transparent:true, opacity:0.22, depthWrite:false});
  box(hall, ENTRY.width - 0.05, ENTRY.height - leafHeight - 0.09, 0.015,
    0, (ENTRY.height + leafHeight + 0.08) / 2, 0.04, glass);
  for (const x of [-0.215, 0.215]) {
    box(hall, 0.026, ENTRY.height - leafHeight - 0.06, 0.03, x, (ENTRY.height + leafHeight + 0.06) / 2, 0.07, darkOak);
  }

  // Mount the slab on its right stile so the open leaf extends into the hall.
  const hinge = new THREE.Group();
  hinge.position.set(half - 0.045, 0, 0.01);
  hinge.rotation.y = -1.31;
  hall.add(hinge);
  const width = ENTRY.width - 0.085;
  box(hinge, width, leafHeight, 0.054, -width / 2, leafHeight / 2 + 0.018, 0, oak);
  for (const x of [-width * 0.26, -width * 0.74]) {
    doorPanel(hinge, width * 0.35, 0.82, x, 0.59, 0.030, oak, darkOak);
    doorPanel(hinge, width * 0.35, 0.93, x, 1.62, 0.030, oak, darkOak);
  }
  handle(hinge, -width + 0.11, 0.036);
  for (const y of [0.27, 1.14, 2.00]) {
    piece(hinge, new THREE.CylinderGeometry(0.014, 0.014, 0.09, 10), brass, 0, y, 0.031);
  }
  const switchX = -half - 0.20;
  box(hall, 0.09, 0.14, 0.018, switchX, 1.08, 0.081, cream);
  box(hall, 0.031, 0.064, 0.022, switchX, 1.09, 0.10, brass);

  wovenRunner(hall, 0.88, 2.55, 0.04, -1.55);
  wovenRunner(hall, 1.02, 1.66, 0, 1.00);
  // A second door and a pendant give the view through the opening depth and scale.
  const frontDoor = new THREE.Group();
  frontDoor.position.set(0.57, 0, -depth + 0.085);
  hall.add(frontDoor);
  const teal = material(0x344f49), tealTrim = material(0x64766b);
  box(frontDoor, 1.23, 2.34, 0.07, 0, 1.17, 0, hallTrim);
  box(frontDoor, 1.07, 2.24, 0.065, 0, 1.12, 0.045, teal);
  for (const x of [-0.246, 0.246]) doorPanel(frontDoor, 0.39, 0.87, x, 0.60, 0.086, teal, tealTrim);
  const frosted = new THREE.MeshStandardMaterial({color:0x8aa8b0, emissive:0x60869b, emissiveIntensity:0.31, roughness:0.58});
  box(frontDoor, 0.84, 0.78, 0.032, 0, 1.64, 0.081, tealTrim);
  box(frontDoor, 0.76, 0.70, 0.018, 0, 1.64, 0.108, frosted);
  box(frontDoor, 0.026, 0.72, 0.021, 0, 1.64, 0.122, teal);
  box(frontDoor, 0.76, 0.026, 0.021, 0, 1.64, 0.122, teal);
  handle(frontDoor, 0.42, 0.094);

  const lampX = 0.08, lampZ = -2.04;
  piece(hall, new THREE.CylinderGeometry(0.009, 0.009, 0.45, 8), brass, lampX, 2.69, lampZ);
  piece(hall, new THREE.CylinderGeometry(0.064, 0.075, 0.046, 16), brass, lampX, 2.45, lampZ);
  const opal = material(0xffe8c8, {emissive:0xffc17e, emissiveIntensity:0.70});
  const shade = piece(hall, new THREE.SphereGeometry(0.155, 20, 14), opal, lampX, 2.32, lampZ);
  shade.scale.y = 0.85;
  const light = new THREE.PointLight(0xffce96, 7.5, 5);
  light.position.set(lampX, 2.21, lampZ);
  hall.add(light);
}

export function addCoffeeTable(scene) {
  const table = new THREE.Group();
  table.position.set(-1.58, 0, 2.55);
  table.rotation.y = -0.11;
  scene.add(table);
  softBox(table, [1.48, 0.073, 0.70], [0, 0.46, 0], walnut, 0.034);
  for (const x of [-0.55, 0.55]) for (const z of [-0.24, 0.24]) {
    const leg = piece(table, new THREE.CylinderGeometry(0.044, 0.028, 0.43, 12), walnut, x, 0.22, z);
    leg.rotation.z = -Math.sign(x) * 0.06;
  }
  const pages = material(0xd7c6a1);
  for (const [x, y, tint, angle] of [[-0.35, 0.52, 0x40544d, 0.06], [-0.30, 0.57, 0x914d42, -0.11]]) {
    const book = new THREE.Group();
    book.position.set(x, y, 0.01);
    book.rotation.y = angle;
    table.add(book);
    const cover = material(tint);
    box(book, 0.35, 0.04, 0.25, 0, 0, 0, pages);
    for (const height of [-0.023, 0.023]) box(book, 0.36, 0.008, 0.26, 0, height, 0, cover);
    box(book, 0.014, 0.05, 0.26, -0.174, 0, 0, cover);
    box(book, 0.15, 0.002, 0.009, 0, 0.028, -0.017, brass);
  }
  const cocoa = material(0x4a3025);
  for (const [x, z] of [[0.12, 0.12], [0.46, -0.13]]) {
    piece(table, new THREE.CylinderGeometry(0.089, 0.073, 0.012, 24), china, x, 0.505, z);
    piece(table, new THREE.CylinderGeometry(0.064, 0.049, 0.10, 24), china, x, 0.561, z);
    piece(table, new THREE.CylinderGeometry(0.057, 0.057, 0.002, 24), cocoa, x, 0.612, z);
    piece(table, new THREE.TorusGeometry(0.03, 0.008, 7, 16), china, x + 0.067, 0.565, z);
  }
  return table;
}

export function addSideboard(scene) {
  const cabinet = new THREE.Group();
  cabinet.position.set(4.05, 0, 0.78);
  cabinet.rotation.y = -Math.PI / 2;
  scene.add(cabinet);
  const paint = material(0x385349), molding = material(0x59695a);
  for (const x of [-0.90, 0.90]) for (const z of [-0.20, 0.20])
    box(cabinet, 0.085, 0.19, 0.08, x, 0.10, z, walnut);
  box(cabinet, 2.08, 0.71, 0.49, 0, 0.53, 0, paint);
  softBox(cabinet, [2.19, 0.057, 0.56], [0, 0.91, 0], walnut, 0.013);
  for (const x of [-0.75, -0.25, 0.25, 0.75]) {
    doorPanel(cabinet, 0.47, 0.53, x, 0.51, 0.255, paint, molding);
    piece(cabinet, new THREE.SphereGeometry(0.021, 10, 7), brass, x + (x < 0 ? 0.12 : -0.12), 0.69, 0.292);
  }
  const profile = [[0,0], [0.10,0], [0.13,0.05], [0.14,0.16], [0.095,0.24], [0.065,0.28], [0.067,0.31]];
  piece(cabinet, new THREE.LatheGeometry(profile.map(([x,y]) => new THREE.Vector2(x,y)), 28), china, -0.68, 0.94, 0);
  const berry = material(0xa7383b);
  const berryGeometry = new THREE.SphereGeometry(0.020, 8, 6);
  const random = seededRandom(312);
  for (let i = 0; i < 7; i++) {
    const base = new THREE.Vector3(-0.68, 1.20, 0);
    const tip = new THREE.Vector3(-0.68 + (random() - 0.5) * 0.48, 1.47 + random() * 0.28, (random() - 0.5) * 0.26);
    const axis = tip.clone().sub(base);
    const twig = piece(cabinet, new THREE.CylinderGeometry(0.004, 0.008, axis.length(), 5), walnut, 0, 0, 0);
    twig.position.copy(base).lerp(tip, 0.5);
    twig.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, axis.normalize());
    for (let n = 0; n < 4; n++) {
      const p = base.clone().lerp(tip, 0.63 + n * 0.12);
      piece(cabinet, berryGeometry, berry, p.x + 0.011 * Math.cos(n * Math.PI), p.y, p.z);
    }
  }
  for (let i = 0; i < 5; i++) {
    piece(cabinet, new THREE.CylinderGeometry(0.164, 0.125, 0.018, 28), china, 0.64, 0.951 + i * 0.018, -0.02);
  }
  const dial = makeTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#edddba"; ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    ctx.fillStyle = "#34362c"; ctx.strokeStyle = ctx.fillStyle;
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "24px Georgia";
    for (let i = 0; i < 60; i++) {
      const angle = (i / 30 - 0.5) * Math.PI;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      ctx.lineWidth = i % 5 ? 1.3 : 3;
      ctx.beginPath(); ctx.moveTo(dx * 116, dy * 116); ctx.lineTo(dx * 121, dy * 121); ctx.stroke();
      if (i % 5 === 0) ctx.fillText(String(i / 5 || 12), dx * 95, dy * 95);
    }
  });
  // The case and hands sit against the wall above the cabinet, clear of the vase.
  const clock = new THREE.Group();
  clock.position.set(0.06, 1.96, -0.39);
  cabinet.add(clock);
  piece(clock, new THREE.CylinderGeometry(0.37, 0.37, 0.08, 60), walnut, 0, 0, 0).rotation.x = Math.PI / 2;
  piece(clock, new THREE.CircleGeometry(0.337, 60), material(0xffffff, {map:dial}), 0, 0, 0.046);
  piece(clock, new THREE.TorusGeometry(0.343, 0.009, 7, 60), brass, 0, 0, 0.05);
  const hands = material(0x33332b);
  const now = new Date();
  for (const [turn, length, width] of [[(now.getHours() + now.getMinutes() / 60) / 12, 0.15, 0.021],
    [now.getMinutes() / 60, 0.23, 0.012]]) {
    const angle = turn * Math.PI * 2;
    const hand = box(clock, width, length, 0.005, Math.sin(angle) * length / 2, Math.cos(angle) * length / 2, 0.055, hands);
    hand.rotation.z = -angle;
  }
  return cabinet;
}

export function addFloorLamp(scene) {
  const lamp = new THREE.Group();
  lamp.position.set(-2.91, 0, 3.67);
  scene.add(lamp);
  piece(lamp, new THREE.CylinderGeometry(0.17, 0.21, 0.054, 32), brass, 0, 0.03, 0);
  piece(lamp, new THREE.CylinderGeometry(0.02, 0.032, 1.37, 16), brass, 0, 0.73, 0);
  const cloth = makeTexture(256, 128, (ctx, w, h) => {
    const pleat = ctx.createLinearGradient(0, 0, 16, 0);
    pleat.addColorStop(0, "#a88d67"); pleat.addColorStop(0.22, "#e1ceaa");
    pleat.addColorStop(0.63, "#e9d5af"); pleat.addColorStop(1, "#a88d67");
    ctx.fillStyle = pleat;
    for (let x = 0; x < w; x += 16) {
      ctx.fillRect(0, 0, 16, h);
      ctx.translate(16, 0);
    }
  });
  const shade = material(0xffebc5, {map:cloth, emissive:0xf3b471, emissiveIntensity:0.48, emissiveMap:cloth, side:THREE.DoubleSide});
  piece(lamp, new THREE.CylinderGeometry(0.18, 0.31, 0.40, 48, 1, true), shade, 0, 1.53, 0);
  for (const [r, y] of [[0.31, 1.33], [0.18, 1.73]]) {
    const trim = piece(lamp, new THREE.TorusGeometry(r, 0.008, 6, 48), brass, 0, y, 0);
    trim.rotation.x = Math.PI / 2;
  }
  const light = new THREE.PointLight(0xffce93, 3.2, 3.9);
  light.position.set(0, 1.37, 0);
  lamp.add(light);
  return lamp;
}

export function addLogBasket(scene) {
  const basket = new THREE.Group();
  basket.position.set(-3.54, 0, -3.68);
  basket.rotation.y = 0.14;
  scene.add(basket);
  const wicker = material(0x906a40), bark = material(0x4d382c), endgrain = material(0xbc9467);
  const radius = 0.28;
  piece(basket, new THREE.CylinderGeometry(radius, 0.22, 0.25, 28), wicker, 0, 0.145, 0);
  for (let i = 0; i < 6; i++) {
    const height = 0.05 + i * 0.043;
    const hoop = piece(basket, new THREE.TorusGeometry(0.228 + i * 0.0105, 0.012, 6, 28), walnut, 0, height, 0);
    hoop.rotation.x = Math.PI / 2;
  }
  const handle = piece(basket, new THREE.TorusGeometry(0.255, 0.018, 8, 28, Math.PI), wicker, 0, 0.22, 0);
  handle.rotation.y = Math.PI / 2;
  for (const [x,y,z,tilt] of [[-0.12,0.28,0,0.12],[0.055,0.28,0.01,-0.12],[-0.048,0.37,-0.01,0.05]]) {
    const log = piece(basket, new THREE.CylinderGeometry(0.071, 0.084, 0.53, 9), [bark, endgrain, endgrain], x, y, z);
    log.rotation.set(Math.PI / 2 - 0.08, 0, tilt);
  }
  return basket;
}
