import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { makeTexture, seededRandom, STAND_RADIUS } from "./tree.js";

export const ORNAMENTS = {
  bauble: { label: "Glass bauble", radius: 0.046, drop: 0.092, variants: ["cranberry", "champagne", "pine", "ice", "pearl"] },
  fluted: { label: "Fluted bauble", radius: 0.055, drop: 0.095, variants: ["champagne", "ice", "cranberry", "pearl"] },
  painted: { label: "Painted bauble", radius: 0.054, drop: 0.094, variants: ["pine", "cranberry", "ice"] },
  finial: { label: "Glass finial", radius: 0.061, drop: 0.105, variants: ["ice", "cranberry", "champagne"] },
  bell: { label: "Sleigh bell", radius: 0.047, drop: 0.081, variants: ["champagne", "pearl", "cranberry"] },
  bow: { label: "Velvet bow", radius: 0.055, drop: 0.054, variants: ["cranberry", "champagne", "pine"] },
  cane: { label: "Candy cane", radius: 0.040, drop: 0.097, variants: ["cranberry"] },
  star: { label: "Gold star", radius: 0.086, drop: -0.082, variants: ["champagne"] }
};
export const SIZES = {
  small: { label: "Small", width: 0.19, height: 0.148, depth: 0.146 },
  medium: { label: "Medium", width: 0.285, height: 0.224, depth: 0.203 },
  large: { label: "Large", width: 0.378, height: 0.271, depth: 0.281 }
};
export const FINISHES = {
  cranberry: { label: "Cranberry", color: 0x9e2836, swatch: "#c34b57", ribbon: 0xe6bc76 },
  champagne: { label: "Champagne", color: 0xcda15f, swatch: "#e3ba7e", ribbon: 0x974b3d },
  pine: { label: "Pine green", color: 0x376350, swatch: "#598975", ribbon: 0xc7a170 },
  ice: { label: "Glacier blue", color: 0x619bbb, swatch: "#85b9d1" },
  pearl: { label: "Winter pearl", color: 0xe4d9be, swatch: "#eee3ce" },
  kraft: { label: "Kraft paper", color: 0xbc9467, swatch: "#c3986c", ribbon: 0x9c3741 }
};
export const WRAPPINGS = ["cranberry", "pine", "kraft"];

const BRASS = new THREE.MeshStandardMaterial({ color: 0xc39a5e, metalness: 0.72, roughness: 0.33 });
const FLOOR_HEIGHT = 0.007;

export function decorationName(item) {
  return item.type === "gift" ? `${SIZES[item.size].label} present` : ORNAMENTS[item.type].label;
}

export function decorationPosition(item, anchors) {
  return item.type === "gift" ? new THREE.Vector3(item.x, FLOOR_HEIGHT, item.z) : anchors.get(item.anchor);
}

function mesh(parent, geometry, material, location = [0, 0, 0]) {
  const piece = new THREE.Mesh(geometry, material);
  piece.position.set(...location);
  piece.castShadow = true;
  piece.receiveShadow = true;
  parent.add(piece);
  return piece;
}

function curve(points) {
  return new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
}

function hook(parent) {
  const hanger = curve([[0.012, -0.006, 0.001], [0.010, 0.008, 0.001], [0, 0.011, 0], [-0.010, 0.003, 0],
    [-0.006, -0.009, 0], [0.005, -0.017, 0.002], [0, -0.032, 0.003]]);
  mesh(parent, new THREE.TubeGeometry(hanger, 23, 0.0016, 5), BRASS);
}

function ribbon(parent, points, width, material) {
  const path = curve(points);
  const vertices = [];
  const uvs = [];
  const indices = [];
  const segments = 28;
  for (let index = 0; index <= segments; index++) {
    const progress = index / segments;
    const point = path.getPointAt(progress);
    const half = width * (0.37 + 0.52 * Math.sin(progress * Math.PI)) * 0.5;
    const tangent = path.getTangentAt(progress);
    const across = new THREE.Vector3(-tangent.y, tangent.x, Math.sin(progress * Math.PI * 2) * 0.38).normalize();
    for (const side of [-1, 1]) vertices.push(...point.clone().addScaledVector(across, side * half).toArray());
    uvs.push(0, progress, 1, progress);
    if (index === segments) continue;
    const a = index * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(parent, geometry, material);
}

function bow(parent, material, x, y, z, scale = 1, tails = true) {
  const group = new THREE.Group();
  parent.add(group);
  group.position.set(x, y, z);
  group.scale.setScalar(scale);
  for (const side of [-1, 1]) {
    const loop = [[0, 0, 0], [side * 0.028, 0.021, 0.013], [side * 0.051, 0.024, 0],
      [side * 0.046, -0.003, -0.008], [side * 0.025, -0.009, -0.003], [0, 0, 0]];
    ribbon(group, loop, 0.026, material);
    if (tails) ribbon(group, [
      [0, 0, -0.005], [side * 0.013, -0.020, 0.001], [side * 0.028, -0.038, 0.001],
      [side * 0.023, -0.063, -0.008]
    ], 0.022, material);
  }
  mesh(group, new RoundedBoxGeometry(0.018, 0.023, 0.024, 3, 0.005), material);
  return group;
}

function star() {
  const vertices = [0, 0, 0.021, 0, 0, -0.021];
  const indices = [];
  for (let point = 0; point < 10; point++) {
    const angle = Math.PI / 2 + point / 10 * Math.PI * 2;
    const radius = point % 2 ? 0.043 : 0.090;
    vertices.push(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
    const current = point + 2;
    const next = (point + 1) % 10 + 2;
    indices.push(0, current, next, 1, next, current);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  const faceted = geometry.toNonIndexed();
  faceted.computeVertexNormals();
  return faceted;
}

function candyStripe() {
  const map = makeTexture(128, 256, (ctx, width, height) => {
    ctx.fillStyle = "#f5e4d0";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#ad3446";
    for (let x = -width; x < width * 2; x += width / 4) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 11, 0);
      ctx.lineTo(x + 11 + width, height);
      ctx.lineTo(x + width, height);
      ctx.closePath();
      ctx.fill();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1);
  return map;
}

function giftPaper(variant) {
  const random = seededRandom(787);
  const base = { cranberry: "#a43140", pine: "#416b57", kraft: "#bfa074" }[variant];
  return makeTexture(256, 256, (ctx, width, height) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);
    for (let step = 0; step < 10500; step++) {
      ctx.fillStyle = step % 2 ? "rgba(245,223,188,.07)" : "rgba(47,24,16,.07)";
      ctx.fillRect(random() * width, random() * height, 0.4 + random() * 1.6, 0.42 + random() * 1.6);
    }
    for (let row = -1; row <= 6; row++) {
      for (let col = -1; col <= 6; col++) {
        const x = col * 48 + (row % 2) * 24;
        const y = row * 45;
        ctx.strokeStyle = variant === "kraft" ? "rgba(99,55,47,.50)" : "rgba(235,209,146,.49)";
        ctx.fillStyle = ctx.strokeStyle;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (variant === "pine") {
          ctx.moveTo(x, y + 8);
          ctx.lineTo(x, y - 8);
          for (let twig = 0; twig < 4; twig++) {
            ctx.moveTo(x - 6 + twig, y + 4 - twig * 3);
            ctx.lineTo(x, y + 6 - twig * 3);
            ctx.lineTo(x + 6 - twig, y + 4 - twig * 3);
          }
          ctx.stroke();
        } else {
          for (let corner = 0; corner < 8; corner++) {
            const angle = corner * Math.PI / 4;
            const r = corner % 2 ? 1.65 : variant === "kraft" ? 3 : 5.6;
            ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
          }
          ctx.fill();
        }
      }
    }
  });
}

function wrapGift(group, size, variant) {
  const { width, height, depth } = SIZES[size];
  const map = giftPaper(variant);
  const paper = new THREE.MeshStandardMaterial({ map, roughness: 0.78 });
  const satin = new THREE.MeshPhysicalMaterial({
    color: FINISHES[variant].ribbon, roughness: 0.48, metalness: 0.22,
    sheen: 0.71, sheenColor: 0xd4a180, side: THREE.DoubleSide
  });
  const strip = 0.020 + width * 0.046;
  mesh(group, new RoundedBoxGeometry(width, height, depth, 4, 0.007), paper, [0, height / 2, 0]);
  mesh(group, new RoundedBoxGeometry(strip, height + 0.003, depth + 0.003, 2, 0.004), satin, [0, height / 2 + 0.0015, 0]);
  mesh(group, new RoundedBoxGeometry(width + 0.003, height + 0.004, strip, 2, 0.004), satin, [0, height / 2 + 0.0015, 0]);
  const top = bow(group, satin, 0, height + 0.020, 0, 0.47 + width * 2.13, false);
  top.rotation.set(-1.05, 0.12, 0.35);
  const seam = new THREE.MeshStandardMaterial({ color: 0x665041, transparent: true, opacity: 0.28, depthWrite: false });
  const fold = mesh(group, new THREE.PlaneGeometry(width * 0.31, 0.0015), seam, [width * 0.25, height * 0.32, depth / 2 + 0.0004]);
  fold.rotation.z = 0.56;
  fold.castShadow = false;
}

function patternedGlass(finish) {
  return makeTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = new THREE.Color(finish.color).getStyle();
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#efcf86";
    for (const y of [82, 91, 158, 170]) ctx.fillRect(0, y, w, 3);
    ctx.strokeStyle = "#fff1cc";
    ctx.lineWidth = 3.5;
    for (let x = 0; x <= w; x += 64) {
      ctx.beginPath();
      for (const [dx, dy] of [[0, -22], [19, 0], [0, 22], [-19, 0], [0, -22]]) {
        ctx.lineTo(x + dx, h / 2 + dy);
      }
      ctx.stroke();
      ctx.fillRect(x - 3, h / 2 - 3, 6, 6);
      ctx.fillRect(x + 30, h / 2 - 2, 4, 4);
    }
  });
}

function turnedGlass(profile, segments = 48) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
}

function glassOrnament(group, type, finish) {
  hook(group);
  mesh(group, new THREE.CylinderGeometry(0.011, 0.014, 0.013, 14), BRASS, [0, -0.036, 0]);
  mesh(group, new THREE.TorusGeometry(0.0062, 0.00155, 5, 12), BRASS, [0, -0.028, 0]);
  const glass = new THREE.MeshPhysicalMaterial({
    color: finish.color, metalness: type === "bell" ? 0.79 : 0.52, roughness: 0.20,
    clearcoat: 1, clearcoatRoughness: 0.10, envMapIntensity: 1.32
  });
  if (type === "bell") {
    glass.side = THREE.DoubleSide;
    mesh(group, turnedGlass([[0.043,-0.111],[0.046,-0.108],[0.046,-0.103],[0.039,-0.098],
      [0.032,-0.081],[0.029,-0.059],[0.023,-0.048],[0.010,-0.040],[0,-0.039]]), glass);
    mesh(group, new THREE.SphereGeometry(0.010, 12, 8), BRASS, [0,-0.111,0]);
    return;
  }
  if (type === "finial") {
    mesh(group, turnedGlass([[0,-0.181],[0.008,-0.161],[0.012,-0.141],[0.021,-0.131],
      [0.026,-0.125],[0.019,-0.120],[0.023,-0.114],[0.038,-0.101],[0.042,-0.090],
      [0.039,-0.079],[0.029,-0.066],[0.015,-0.055],[0.011,-0.041],[0,-0.039]]), glass);
    return;
  }
  const radius = type === "bauble" ? 0.046 : 0.053;
  const geometry = new THREE.SphereGeometry(radius, type === "fluted" ? 96 : 32, 28);
  if (type === "fluted") {
    const points = geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i), z = points.getZ(i);
      const fold = 0.94 + 0.075 * Math.cos(16 * Math.atan2(z, x) + 0.7 * points.getY(i) / radius);
      points.setXYZ(i, x * fold, points.getY(i), z * fold);
    }
    geometry.computeVertexNormals();
  }
  if (type === "painted") {
    glass.map = patternedGlass(finish);
    glass.color.setHex(0xffffff);
    glass.roughness = 0.32;
  }
  mesh(group, geometry, glass, [0, -0.041 - radius, 0]);
}

export function createDecorationFactory() {
  const prototypes = new Map();
  function createPrototype(item) {
    const group = new THREE.Group();
    const finish = FINISHES[item.variant];
    if (item.type === "gift") {
      wrapGift(group, item.size, item.variant);
    }
    if (["bauble", "fluted", "painted", "finial", "bell"].includes(item.type)) {
      glassOrnament(group, item.type, finish);
    }
    if (item.type === "bow") {
      hook(group);
      const velvet = new THREE.MeshPhysicalMaterial({
        color: finish.color, roughness: 0.76, sheen: 1, sheenRoughness: 0.61,
        sheenColor: finish.color, side: THREE.DoubleSide
      });
      bow(group, velvet, 0, -0.053, 0.008);
    }
    if (item.type === "cane") {
      hook(group);
      const cane = curve([[-0.027, -0.053, 0], [-0.019, -0.034, 0], [0.002, -0.031, 0],
        [0.017, -0.046, 0], [0.017, -0.075, 0], [0.016, -0.111, 0], [0.010, -0.159, 0]]);
      const gloss = new THREE.MeshPhysicalMaterial({ map: candyStripe(), roughness: 0.25, clearcoat: 0.47 });
      mesh(group, new THREE.TubeGeometry(cane, 44, 0.0092, 10), gloss);
      const cap = new THREE.MeshStandardMaterial({ color: 0xf3e7d2, roughness: 0.31 });
      for (const end of [0, 1]) mesh(group, new THREE.SphereGeometry(0.0090, 12, 8), cap, cane.getPoint(end).toArray());
    }
    if (item.type === "star") {
      mesh(group, star(), new THREE.MeshPhysicalMaterial({
        color: 0xe1ac55, metalness: 0.8, roughness: 0.26, clearcoat: 0.42,
        emissive: 0x795126, emissiveIntensity: 0.22, envMapIntensity: 1.28
      }), [0, 0.080, 0]);
      mesh(group, new THREE.CylinderGeometry(0.012, 0.018, 0.084, 12), BRASS, [0, -0.020, 0]);
    }
    return group;
  }
  return item => {
    const key = [item.type, item.size, item.variant].join("/");
    if (!prototypes.has(key)) prototypes.set(key, createPrototype(item));
    return prototypes.get(key).clone();
  };
}

export function placementError(item, existing, anchors) {
  if (item.type !== "gift") {
    const point = anchors.get(item.anchor);
    if (!point || (item.type === "star") !== (item.anchor === "top")) return "Aim at a branch on the tree.";
    const ornament = ORNAMENTS[item.type];
    const center = point.clone().add(new THREE.Vector3(0, -ornament.drop, 0));
    for (const other of existing) {
      if (other.id === item.id || other.type === "gift") continue;
      if (other.anchor === item.anchor) {
        return item.type === "star" ? "The treetop already has a star." : "That branch already has a decoration.";
      }
      const shape = ORNAMENTS[other.type];
      const otherCenter = anchors.get(other.anchor).clone().add(new THREE.Vector3(0, -shape.drop, 0));
      if (center.distanceTo(otherCenter) < (ornament.radius + shape.radius) * 0.88) {
        return "Give the nearby decoration a little room.";
      }
    }
    return "";
  }
  const size = SIZES[item.size];
  const halfWidth = size.width / 2;
  const halfDepth = size.depth / 2;
  if (Math.hypot(item.x, item.z) > 1.71) return "Keep the present on the floor near the tree.";
  const standX = Math.max(0, Math.abs(item.x) - halfWidth);
  const standZ = Math.max(0, Math.abs(item.z) - halfDepth);
  if (Math.hypot(standX, standZ) < STAND_RADIUS + 0.012) return "The tree stand is in the way.";
  for (const other of existing) {
    if (other.type !== "gift" || other.id === item.id) continue;
    const footprint = SIZES[other.size];
    if (Math.abs(item.x - other.x) < halfWidth + footprint.width / 2 + 0.006 &&
        Math.abs(item.z - other.z) < halfDepth + footprint.depth / 2 + 0.006) {
      return "That spot overlaps another present.";
    }
  }
  return "";
}
