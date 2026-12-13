import * as THREE from "three";
import { seededRandom } from "./config.js";

const tau = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);

function lathe(points, segments = 112) {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    segments
  );
}

// A series of horizontal rings, with an optional change in radius or height
// around each ring. The duplicated seam normals are joined after shaping.
function sculpt(steps, sides, surface) {
  const positions = [],
    indices = [],
    colors = [],
    uvs = [];
  for (let j = 0; j <= steps; j++) {
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * tau;
      const [r, y, shade = 1, dx = 0, dz = 0] = surface(j / steps, a);
      positions.push(Math.sin(a) * r + dx, y, Math.cos(a) * r + dz);
      colors.push(shade, shade, shade);
      uvs.push(i / sides, j / steps);
      if (i < sides && j < steps) {
        const start = j * (sides + 1) + i;
        const next = start + sides + 1;
        indices.push(start, start + 1, next, next, start + 1, next + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const normal = g.attributes.normal;
  for (let i = 0; i < normal.count; i += sides + 1) {
    const n = new THREE.Vector3().fromBufferAttribute(normal, i);
    n.add(new THREE.Vector3().fromBufferAttribute(normal, i + sides)).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
    normal.setXYZ(i + sides, n.x, n.y, n.z);
  }
  return g;
}

function buttercream(radius, height, smooth) {
  // Rounded shoulders, slight palette knife ridges and small irregularities.
  return sculpt(112, 144, (t, angle) => {
    const edge = Math.min(1, Math.min(t, 1 - t) * 16);
    const ridge = t * 15 * tau + Math.sin(angle * 3 + t * 6) * 0.86 + Math.sin(angle * 7) * 0.51;
    const smear = Math.cos(6 * angle + t * 4) * Math.cos(13 * angle + t * 8);
    const amplitude = smooth ? 0.0003 : 0.0028 * (1 + 0.85 * smear);
    const thickness = amplitude * (Math.sin(ridge) + 0.44 * Math.sin(2 * ridge)) + 0.006 * Math.sin(angle * 5 + 4 * t);
    const r = radius + thickness - (1 - edge) ** 3 * 0.069;
    return [r, t * height, (0.72 + 0.37 * t) * (0.76 + edge * 0.24)];
  });
}

function ganache(radius, height, random) {
  const drips = Array.from({ length: Math.round(radius * 7.5) }, (_, i) => ({
    depth: (0.17 + random() * 0.38) * (i % 2 ? 1 : 0.57),
    width: 0.1 + random() * 0.08
  }));
  const rim = [
    [-0.04, 0],
    [0.006, -0.02],
    [0.039, 0],
    [0.051, 0.03],
    [0.052, 0.074],
    [0.049, 0.12],
    [0.033, 0.16],
    [0, 0.177],
    [-0.097, 0.18]
  ];
  return sculpt(rim.length - 1, drips.length * 36, (t, angle) => {
    const x = (angle / tau) * drips.length;
    const { depth, width } = drips[Math.floor(x) % drips.length];
    const center = ((x % 1) - 0.5) / width;
    const drop = depth * Math.exp(-Math.pow(center, 2)) + 0.024 * Math.cos(x * tau);
    const [r, y] = rim[Math.round(t * (rim.length - 1))];
    return [radius + r, height - 0.15 + y - (1 - Math.min(t / 0.67, 1) ** 2) * drop, 0.67 + 0.33 * Math.min(1, t * 3)];
  });
}

function frostingPeak() {
  // The star tip twists as it lifts, drawing the flutes into a curved point.
  return sculpt(24, 48, (t, angle) => {
    const swirl = 8 * (angle - 1.68 * t);
    const flute = 0.87 + 0.16 * Math.cos(swirl) - 0.047 * Math.cos(swirl * 2);
    const radius = 0.184 * Math.pow(1 - t, 0.65) * (1 + 0.21 * Math.sin(t * tau)) * flute;
    return [
      radius,
      t * 0.34,
      (0.66 + flute * 0.35) * (0.68 + 0.32 * Math.min(t * 4, 1)),
      0.078 * t ** 3,
      -0.04 * t ** 2
    ];
  });
}

function fruitRadius(t) {
  return 0.186 * Math.pow(Math.sin(Math.PI * t), 0.48) * (1.33 - 0.73 * t);
}

function strawberry() {
  return sculpt(48, 56, (t, angle) => {
    const row = t * 8;
    const col = (angle / tau) * 11 + Math.round(row) * 0.5;
    const d = 34 * ((row - Math.round(row)) ** 2 + (col - Math.round(col)) ** 2);
    const dent = Math.exp(-d) * Math.sin(Math.PI * t);
    return [fruitRadius(t) * (1 - 0.085 * dent), t * 0.48, 0.72 + 0.28 * t - 0.35 * dent, 0.035 * t * t];
  });
}

function petal() {
  return sculpt(12, 18, (t, a) => {
    const radius = 0.081 * Math.sin(t * Math.PI) ** 0.56 * (0.74 + 0.57 * t);
    return [radius, 0.19 * t, 0.52 + 0.48 * t, 0, t * t * 0.063];
  }).scale(1, 1, 0.39);
}

function texture(size, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d"), size);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

function material(color, options) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.68, ...options });
}

export function createIngredients() {
  const random = seededRandom(14);
  const grain = texture(512, (ctx, size) => {
    const data = ctx.createImageData(size, size);
    for (let i = 0; i < data.data.length; i += 4) {
      const value = 229 + random() * 26 - (random() < 0.048 ? 69 : 0);
      data.data.set([value, value, value, 255], i);
    }
    ctx.putImageData(data, 0, 0);
  });
  grain.repeat.set(2, 0.25);
  const fade = texture(128, (ctx, size) => {
    const stops = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [t, alpha] of [
      [0, 1],
      [0.48, 0.8],
      [0.77, 0.32],
      [1, 0]
    ])
      stops.addColorStop(t, `rgba(255,255,255,${alpha})`);
    ctx.fillStyle = stops;
    ctx.fillRect(0, 0, size, size);
  });
  const shapes = {
    ball: new THREE.SphereGeometry(1, 16, 12),
    pearl: new THREE.SphereGeometry(1, 8, 6),
    cream: frostingPeak(),
    berry: strawberry(),
    petal: petal(),
    sprinkle: new THREE.CapsuleGeometry(0.014, 0.065, 3, 6),
    disc: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    candle: lathe(
      [
        [0, 0],
        [0.051, 0],
        [0.051, 0.99],
        [0.047, 1],
        [0, 0.996]
      ],
      28
    ),
    wick: new THREE.CylinderGeometry(0.008, 0.01, 0.09, 8)
  };
  const helix = Array.from({ length: 127 }, (_, i) => {
    const a = (i / 126) * tau * 7;
    return new THREE.Vector3(0.048 * Math.sin(a), 0.013 + (i / 126) * 0.965, 0.048 * Math.cos(a));
  });
  shapes.stripe = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix), 152, 0.009, 6);

  const mats = {
    gold: material(0xf5b04b, { metalness: 0.44, roughness: 0.23 }),
    porcelain: material(0xfbe8d5, { roughness: 0.38 }),
    pearl: material(0xffefcf, { roughness: 0.19 }),
    berry: material(0xde1529, { vertexColors: true, roughness: 0.32 }),
    seed: material(0xffbc63, { roughness: 0.46 }),
    leaf: material(0x55732a),
    blueberry: material(0x343052, { roughness: 0.49 }),
    wick: material(0x321a15),
    wax: material(0xfff4db, { roughness: 0.28 }),
    pink: material(0xff80a2, { vertexColors: true }),
    white: material(0xfff8db, { vertexColors: true }),
    center: material(0xffaa21),
    contact: new THREE.MeshBasicMaterial({
      map: fade,
      transparent: true,
      depthWrite: false,
      color: 0x602112,
      opacity: 0.48
    })
  };
  return { shapes, mats, grain };
}

function mesh(parent, shape, surface, y = 0) {
  const obj = new THREE.Mesh(shape, surface);
  obj.castShadow = !surface.transparent;
  obj.receiveShadow = true;
  obj.position.y = y;
  parent.add(obj);
  return obj;
}

// Use instances for repeated sugar pearls, fruit seeds and piping.
function batches(parent) {
  const types = new Map();
  const stamp = new THREE.Object3D();
  function put(shape, mat, x, y, z, scale = 1, rotation = [0, 0, 0]) {
    const id = shape.uuid + mat.uuid;
    if (!types.has(id)) types.set(id, { shape, mat, transforms: [] });
    stamp.position.set(x, y, z);
    if (Array.isArray(scale)) stamp.scale.set(...scale);
    else stamp.scale.setScalar(scale);
    stamp.rotation.set(...rotation, "YXZ");
    stamp.updateMatrix();
    types.get(id).transforms.push(stamp.matrix.clone());
  }
  function finish() {
    for (const { shape, mat, transforms } of types.values()) {
      const instances = new THREE.InstancedMesh(shape, mat, transforms.length);
      transforms.forEach((transform, i) => instances.setMatrixAt(i, transform));
      instances.castShadow = instances.receiveShadow = !mat.transparent;
      parent.add(instances);
    }
  }
  return { put, finish };
}

export function createStand({ mats, shapes }) {
  const stand = new THREE.Group();
  const profile = [
    [0, 0],
    [1.12, 0],
    [1.16, 0.04],
    [1.15, 0.08],
    [1.06, 0.12],
    [0.88, 0.14],
    [0.65, 0.19],
    [0.48, 0.26],
    [0.4, 0.35],
    [0.38, 0.42],
    [0.42, 0.47],
    [0.41, 0.51],
    [0.38, 0.54],
    [0.38, 0.89],
    [0.45, 1.01],
    [0.58, 1.08],
    [0.96, 1.13],
    [2.55, 1.17],
    [2.75, 1.21],
    [2.83, 1.26],
    [2.84, 1.312],
    [2.8, 1.344],
    [2.76, 1.34],
    [2.66, 1.303],
    [0, 1.3]
  ];
  mesh(stand, lathe(profile, 168), mats.porcelain);
  for (const [r, y, thickness] of [
    [2.826, 1.327, 0.018],
    [2.68, 1.312, 0.009],
    [1.15, 0.071, 0.014],
    [0.407, 0.51, 0.014]
  ]) {
    const trim = new THREE.TorusGeometry(r, thickness, 8, 160).rotateX(Math.PI / 2);
    mesh(stand, trim, mats.gold, y);
  }
  const shade = mesh(stand, shapes.disc, mats.contact, 0.001);
  shade.scale.set(1.72, 1, 1.72);
  const shadow = mesh(stand, shapes.disc, mats.contact, 0);
  shadow.position.x = 0.85;
  shadow.position.z = -0.53;
  shadow.scale.set(3.25, 1, 2.13);
  return stand;
}

export function cakeLayout(tiers) {
  const radii = [[2.29], [2.29, 1.61], [2.29, 1.65, 1.07]][tiers - 1];
  const height = [1.87, 1.36, 1.13][tiers - 1];
  return radii.map((radius, index) => ({
    radius,
    height,
    index,
    base: 1.3 + height * index,
    top: index === tiers - 1
  }));
}

function pipedBorder(put, layout, shapes, mats, cream, berries) {
  const { radius, height } = layout;
  const count = berries ? 3 * Math.round((radius * tau) / 0.855) : Math.round((radius * tau) / 0.285);
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count;
    const r = radius - 0.09;
    const x = Math.sin(a),
      z = Math.cos(a);
    if (!berries || i % 3 !== 0) {
      put(shapes.cream, cream, r * x, height - 0.03, r * z, 1, [0, a, 0]);
      put(shapes.disc, mats.contact, r * x, height + 0.004, r * z, 0.23);
    }
  }
  // Small piped shells close the seam at the base of each layer.
  const shells = Math.round(radius * 32);
  for (let i = 0; i < shells; i++) {
    const a = (tau * i) / shells,
      r = radius + 0.015;
    put(shapes.cream, cream, r * Math.sin(a), 0.028, r * Math.cos(a), [0.7, 0.54, 0.71], [0, a, -0.58]);
  }
  // Scallops of sugar pearls follow the curved wall.
  const loops = Math.round(radius * 5);
  for (let i = 0; i < loops * 19; i++) {
    const a = (tau * i) / (loops * 19);
    const large = i % 19 === 0;
    const y = height - 0.22 - 0.33 * Math.sin((Math.PI * (i % 19)) / 19);
    put(
      shapes.pearl,
      large ? mats.gold : mats.pearl,
      radius * Math.sin(a),
      y,
      radius * Math.cos(a),
      large ? 0.058 : 0.027
    );
  }
}

function berries(put, layout, shapes, mats, piped, random) {
  const { radius, height } = layout;
  const count = piped ? Math.round((radius * tau) / 0.855) : Math.round(radius * 7);
  const r = radius - (piped ? 0.13 : 0.185);
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count;
    const x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      y = height - 0.012;
    const size = 0.86 + random() * 0.24;
    put(shapes.disc, mats.contact, x, height + 0.002, z, 0.31);
    put(shapes.berry, mats.berry, x, y, z, size, [0, a, 0]);
    for (let row = 1; row < 8; row++) {
      const t = row / 8;
      for (let col = 0; col < 11; col++) {
        const angle = ((col - row * 0.5) * tau) / 11 + a;
        const rr = fruitRadius(t) * size * (1 - 0.05 * Math.sin(Math.PI * t));
        const offset = 0.035 * t * t * size;
        put(
          shapes.pearl,
          mats.seed,
          x + rr * Math.sin(angle) + Math.cos(a) * offset,
          y + t * 0.48 * size,
          z + rr * Math.cos(angle) - Math.sin(a) * offset,
          [0.006, 0.012, 0.006],
          [0, angle, -0.23]
        );
      }
    }
    for (let j = 0; j < 5; j++) {
      const tilt = a + (j * tau) / 5;
      put(shapes.petal, mats.leaf, x, y + 0.023, z, [0.61, 1.32, 1], [1.41, tilt, 0]);
    }
    const b = a + 0.17 / r;
    const inner = r - 0.215;
    put(shapes.ball, mats.blueberry, Math.sin(b) * inner, height + 0.104, Math.cos(b) * inner, 0.121);
    put(shapes.pearl, mats.gold, Math.sin(a - 0.22 / r) * inner, height + 0.049, Math.cos(a - 0.22 / r) * inner, 0.054);
  }
}

function flowers(put, layout, shapes, mats, piped) {
  const { radius, height } = layout;
  const count = Math.round(radius * 5);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * tau;
    const r = radius - (piped ? 0.25 : 0.21);
    const x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    const y = height + (piped ? 0.232 : 0.116);
    const center = new THREE.Vector3(x, y, z);
    const rotation = new THREE.Euler(0.63 + 0.14 * Math.sin(5 * a), a, 0, "YXZ");
    const face = up.clone().applyEuler(rotation);
    for (let j = 0; j < 7; j++) {
      const turn = new THREE.Quaternion().setFromEuler(rotation);
      turn.multiply(new THREE.Quaternion().setFromAxisAngle(up, (j * tau) / 7));
      turn.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 1.33));
      const euler = new THREE.Euler().setFromQuaternion(turn, "YXZ");
      put(shapes.petal, i % 2 ? mats.white : mats.pink, x, y, z, [0.78, 1.22, 0.75], [euler.x, euler.y, euler.z]);
    }
    for (let j = 0; j < 3; j++) {
      put(shapes.petal, mats.leaf, x, height + 0.025, z, [0.85, 1.35, 1], [1.37, a + 1.8 * j, 0]);
    }
    center.addScaledVector(face, 0.044);
    put(shapes.ball, mats.center, center.x, center.y, center.z, 0.068);
  }
}

function sprinkles(put, layout, shapes, mats, random, drip) {
  const colors = [0xfe506b, 0xffd146, 0x66cbb2, 0xb087de, 0xfff2da, 0xff9764].map((c) => material(c));
  const { radius, height, top } = layout;
  for (let i = 0; i < radius * 149; i++) {
    const a = random() * tau;
    const side = random() < 0.62;
    const r = side ? radius + 0.01 : radius * (top ? Math.sqrt(random()) * 0.92 : 0.82 + 0.13 * random());
    const y = side ? 0.17 + (height - 0.41) * random() * (drip ? 0.58 : 1) : height + (drip ? 0.041 : 0.014);
    const mat = colors[Math.floor(random() * colors.length)];
    put(
      shapes.sprinkle,
      mat,
      r * Math.sin(a),
      y,
      r * Math.cos(a),
      0.72 + random() * 0.46,
      side ? [0, a, random() * Math.PI] : [Math.PI / 2, random() * tau, 0]
    );
  }
}

export function createTier(layout, config, palette, ingredients) {
  const { shapes, mats, grain } = ingredients;
  const { radius, height, index } = layout;
  const random = seededRandom(config.seed + index * 334);
  const tier = new THREE.Group();
  const { put, finish } = batches(tier);
  const piped = config.icing === "piped",
    drip = config.icing === "drip";
  const side = new THREE.Color(palette.side);
  const pink = material(side, { map: grain, bumpMap: grain, bumpScale: 0.058, vertexColors: true });
  const cream = material(palette.icing, { vertexColors: true, roughness: 0.53 });
  mesh(tier, buttercream(radius, height, config.icing === "smooth"), pink);
  const topColor = drip ? palette.icing : side.clone().lerp(new THREE.Color(palette.top), 0.4);
  const top = material(topColor, { bumpMap: grain, bumpScale: 0.022 });
  mesh(
    tier,
    new THREE.CylinderGeometry(radius - 0.068, radius - 0.068, 0.052, 144),
    top,
    height - (drip ? -0.004 : 0.026)
  );
  put(shapes.disc, mats.contact, 0, 0.009, 0, radius * 1.21);
  if (drip)
    mesh(tier, ganache(radius, height, random), material(palette.icing, { vertexColors: true, roughness: 0.25 }));
  if (piped) pipedBorder(put, layout, shapes, mats, cream, config.topping === "berries");
  if (config.topping === "berries") berries(put, layout, shapes, mats, piped, random);
  if (config.topping === "flowers") flowers(put, layout, shapes, mats, piped);
  if (config.topping === "sprinkles") sprinkles(put, layout, shapes, mats, random, drip);
  finish();
  tier.position.y = layout.base;
  return tier;
}

export function createCandles(layout, count, { shapes, mats }) {
  const group = new THREE.Group();
  const { put, finish } = batches(group);
  const tips = [];
  const radius = layout.radius - 0.49;
  const columns = count > 6 ? Math.ceil(count / 2) : count;
  for (let i = 0; i < count; i++) {
    const back = count > 6 && i % 2 === 0;
    const fraction = count === 1 ? 0 : (i / (count - 1) - 0.5) * 2;
    const thin = count > 6 && radius < 0.7 ? 0.78 : 1;
    const x = fraction * radius * Math.min(0.93, (columns - 1) * 0.36);
    const z = (back ? -0.68 : count > 6 ? 0.45 : 0.25) * radius * Math.sqrt(1 - fraction * fraction * 0.9);
    const height = (back ? 1.04 : 0.85) + 0.045 * Math.cos(i * 2.9);
    put(shapes.candle, mats.wax, x, 0, z, [thin, height, thin]);
    put(shapes.stripe, mats.gold, x, 0, z, [thin, height, thin]);
    put(shapes.wick, mats.wick, x, height + 0.035, z);
    put(shapes.disc, mats.contact, x, 0.037, z, 0.109);
    tips.push(new THREE.Vector3(x, height + 0.058, z));
  }
  finish();
  group.position.y = layout.base + layout.height;
  return { group, tips };
}
