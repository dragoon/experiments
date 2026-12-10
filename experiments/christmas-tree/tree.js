import * as THREE from "three";

export const TREE_TOP = new THREE.Vector3(0.044, 2.23, -0.021);
export const STAND_RADIUS = 0.255;

const UP = new THREE.Vector3(0, 1, 0);
const FULL_TURN = Math.PI * 2;

export function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function makeTexture(width, height, paint, color = true) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function barkMaterial() {
  const random = seededRandom(6650);
  const map = makeTexture(128, 256, (ctx, width, height) => {
    ctx.fillStyle = "#594335";
    ctx.fillRect(0, 0, width, height);
    for (let streak = 0; streak < 520; streak++) {
      const x = random() * width;
      const y = random() * height;
      const length = 6 + random() * 80;
      ctx.strokeStyle = streak % 3 ? "rgba(23,16,12,.21)" : "rgba(173,133,92,.25)";
      ctx.lineWidth = 0.35 + random() * 2.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + random() * 4 - 2, y + length * 0.5, x + random() * 4 - 2, y + length);
      ctx.stroke();
    }
  });
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.007, roughness: 0.96 });
}

function trunkCenter(height) {
  return new THREE.Vector3(
    0.021 * Math.sin(height * 3.9) + 0.016 * height,
    height,
    -0.010 * Math.sin(height * 5) - 0.013 * height
  );
}

function createTrunk() {
  const profile = [[0.049, 0.055], [0.046, 0.28], [0.035, 0.57], [0.028, 0.94], [0.019, 1.35], [0.011, 1.75],
    [0.005, 2.08], [0.001, 2.23]];
  const geometry = new THREE.LatheGeometry(profile.map(([radius, height]) => new THREE.Vector2(radius, height)), 15);
  const positions = geometry.attributes.position;
  for (let index = 0; index < positions.count; index++) {
    const height = positions.getY(index);
    const offset = trunkCenter(height);
    const angle = Math.atan2(positions.getZ(index), positions.getX(index));
    const shape = 1 + 0.09 * Math.sin(angle * 5 + height * 3) + 0.035 * Math.cos(angle * 9);
    positions.setX(index, positions.getX(index) * shape + offset.x);
    positions.setZ(index, positions.getZ(index) * shape + offset.z);
  }
  geometry.computeVertexNormals();
  const trunk = new THREE.Mesh(geometry, barkMaterial());
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  return trunk;
}

function makeStand() {
  const group = new THREE.Group();
  const stand = new THREE.Mesh(
    new THREE.LatheGeometry([
      [0, 0.015], [0.222, 0.015], [0.249, 0.027], [0.255, 0.045], [0.246, 0.057],
      [0.193, 0.065], [0.129, 0.086], [0.107, 0.111], [0.1, 0.155], [0.091, 0.164],
      [0.063, 0.164], [0.06, 0.08], [0, 0.08]
    ].map(([radius, height]) => new THREE.Vector2(radius, height)), 44),
    new THREE.MeshStandardMaterial({ color: 0x342923, metalness: 0.46, roughness: 0.57 })
  );
  stand.castShadow = true;
  stand.receiveShadow = true;
  group.add(stand);
  return group;
}

function needleGeometry() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([
    0, 0, 0, -0.6, 0.29, 0.12, 0, 0.35, 0.38, 0.6, 0.29, 0.12,
    -0.38, 0.73, 0.35, 0, 0.74, 0.53, 0.38, 0.73, 0.35, 0, 1, 0.86
  ], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 4, 7, 5, 5, 7, 6]);
  geometry.computeVertexNormals();
  return geometry;
}

export function buildTree({ compact }) {
  const random = seededRandom(287499);
  const group = new THREE.Group();
  const anchors = new Map();
  const wood = [];
  const foliage = [];
  const twigCenters = [];
  const branchRandom = seededRandom(21731);
  const colors = [0x294b31, 0x31543a, 0x365b40, 0x40644a, 0x4a704b, 0x526f4a, 0x607a55].map(value => new THREE.Color(value));
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  const inner = new THREE.Color(0x253d2d);

  function stick(from, to, radius) {
    wood.push({ from, to, radius });
  }

  function addNeedles(from, to, density, lightness) {
    const axis = to.clone().sub(from).normalize();
    const horizontal = axis.clone().cross(UP).normalize();
    if (horizontal.lengthSq() < 0.01) horizontal.set(1, 0, 0);
    const normal = horizontal.clone().cross(axis).normalize();
    const rows = Math.max(2, Math.round(from.distanceTo(to) * density));
    for (let row = 0; row < rows; row++) {
      const progress = (row + 0.28) / rows;
      const location = from.clone().lerp(to, progress);
      const needlesPerRow = row % 4 === 0 ? 4 : 3;
      for (let index = 0; index < needlesPerRow; index++) {
        const angle = (index / needlesPerRow) * FULL_TURN + (row % 2) * 0.53 + (random() - 0.5) * 0.63;
        const vector = axis.clone().multiplyScalar(0.48 + random() * 0.65)
          .addScaledVector(horizontal, Math.cos(angle) * (0.95 + random() * 0.40))
          .addScaledVector(normal, Math.sin(angle) * (0.34 + random() * 0.51))
          .normalize();
        const length = (0.023 + random() * 0.036) * (1.09 - progress * 0.30) * lightness;
        const width = 0.0021 + random() * 0.0020;
        const tone = Math.floor(random() * colors.length);
        const roll = (random() - 0.5) * 1.25;
        const keepSample = random();
        if (compact && keepSample < 0.42) continue;
        foliage.push({ location, vector, length, width, roll, tone, progress, lightness });
      }
    }
  }

  function makeTwig(from, to, radius, lightness) {
    const mid = from.clone().lerp(to, 0.59).addScaledVector(UP, -0.007);
    twigCenters.push(mid, mid.clone().lerp(to, 0.65));
    stick(from, mid, radius);
    stick(mid, to, radius * 0.59);
    addNeedles(from, mid, 151, lightness);
    addNeedles(mid, to, 163, lightness);
  }

  function makeBranch(id, height, angle, extent, rise) {
    const forward = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const across = new THREE.Vector3(-forward.z, 0, forward.x);
    const root = trunkCenter(height);
    const bend = (branchRandom() - 0.5) * 0.18;
    const droop = 0.035 + 0.088 * extent;
    const scale = THREE.MathUtils.clamp(0.72 + extent * 0.45, 0.77, 1.12);
    function position(progress) {
      return root.clone()
        .addScaledVector(forward, extent * progress)
        .addScaledVector(across, bend * extent * progress ** 1.45)
        .addScaledVector(UP, rise * progress - Math.sin(progress * Math.PI) * droop);
    }

    for (let step = 0; step < 5; step++) {
      const from = position(step / 5);
      const to = position((step + 1) / 5);
      stick(from, to, (0.0023 + extent * 0.015) * (1 - 0.17 * step));
      if (step > 0) addNeedles(from, to, 120, scale * 0.87);
    }

    const twigCount = Math.max(5, Math.round(extent * 19));
    for (let step = 0; step < twigCount; step++) {
      const progress = 0.18 + (step + branchRandom() * 0.75) / twigCount * 0.79;
      const length = (0.088 + extent * 0.35) * (1 - progress * 0.69) * (0.70 + branchRandom() * 0.60);
      const direction = step % 2 ? 1 : -1;
      const start = position(progress);
      const tip = start.clone().addScaledVector(forward, length * (0.55 + branchRandom() * 0.37))
        .addScaledVector(across, length * direction * (0.43 + branchRandom() * 0.38))
        .addScaledVector(UP, (branchRandom() - 0.34) * length * 0.89);
      makeTwig(start, tip, 0.0012 + length * 0.012, scale);

      if (extent > 0.21 && step % 4 !== 0) {
        for (const side of [-1, 1]) {
          const base = start.clone().lerp(tip, 0.31 + branchRandom() * 0.37);
          const spur = base.clone().lerp(tip, 0.49).addScaledVector(across, side * length * 0.29)
            .addScaledVector(forward, length * 0.16).addScaledVector(UP, (branchRandom() - 0.30) * length * 0.55);
          makeTwig(base, spur, 0.00085 + length * 0.004, scale * 0.92);
        }
      }
      if (length > 0.076 && progress > 0.50 && step % 2 === 0) {
        anchors.set(`branch-${id}-twig-${step}`, tip.clone().lerp(start, 0.035));
      }
    }

    const terminal = position(1);
    const tip = terminal.clone().addScaledVector(forward, 0.044);
    makeTwig(position(0.86), tip, 0.0013, scale);
    if (extent > 0.14) {
      anchors.set(`branch-${id}-tip`, terminal.lerp(tip, 0.82));
    }
  }

  let id = 0;
  const tiers = [
    [0.34, 6, 0.85], [0.46, 7, 0.92], [0.62, 8, 0.87], [0.78, 8, 0.83], [0.94, 8, 0.74],
    [1.09, 7, 0.68], [1.25, 7, 0.59], [1.39, 7, 0.49], [1.53, 7, 0.45], [1.66, 7, 0.35],
    [1.79, 6, 0.29], [1.90, 6, 0.21], [2.00, 5, 0.16], [2.10, 5, 0.106], [2.17, 4, 0.056]
  ];
  tiers.forEach(([base, count, radius], tier) => {
    const rotation = tier * 2.39996 + branchRandom() * 0.45;
    for (let limb = 0; limb < count; limb++) {
      const height = base + (branchRandom() - 0.5) * (tier > 10 ? 0.044 : 0.158);
      const angle = rotation + limb / count * FULL_TURN + (branchRandom() - 0.5) * 0.57;
      const extent = radius * (0.67 + branchRandom() * 0.52) * (1 + 0.11 * Math.cos(angle + tier * 0.43));
      const rise = (branchRandom() - 0.31) * 0.19 + 0.043;
      makeBranch(id++, height, angle, extent, tier > 11 ? 0.031 : rise);
    }
  });

  for (let branch = 0; branch < 28; branch++) {
    const height = 0.44 + branchRandom() * 1.41;
    makeBranch(id++, height, branchRandom() * FULL_TURN, 0.12 + (2.2 - height) * 0.16, 0.10 + branchRandom() * 0.06);
  }
  anchors.set("top", TREE_TOP.clone());

  const twigs = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.48, 1, 1, 5),
    new THREE.MeshStandardMaterial({ color: 0x66533b, roughness: 0.98 }),
    wood.length
  );
  const span = new THREE.Vector3();
  wood.forEach(({ from, to, radius }, index) => {
    span.subVectors(to, from);
    transform.position.copy(from).lerp(to, 0.5);
    transform.scale.set(radius, span.length(), radius);
    transform.quaternion.setFromUnitVectors(UP, span.normalize());
    transform.updateMatrix();
    twigs.setMatrixAt(index, transform.matrix);
  });
  twigs.castShadow = true;
  twigs.receiveShadow = true;

  const needles = new THREE.InstancedMesh(
    needleGeometry(),
    new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.82 }),
    foliage.length
  );
  foliage.forEach(({ location, vector, length, width, roll, tone, progress, lightness }, index) => {
    transform.position.copy(location);
    transform.quaternion.setFromUnitVectors(UP, vector);
    transform.rotateY(roll);
    transform.scale.set(width, length, width * 3.4);
    transform.updateMatrix();
    needles.setMatrixAt(index, transform.matrix);
    color.copy(colors[tone]).lerp(inner, (1 - progress) * 0.19 + (1.15 - lightness) * 0.32);
    needles.setColorAt(index, color);
  });
  needles.castShadow = true;
  needles.receiveShadow = !compact;
  group.add(makeStand(), createTrunk(), twigs, needles);
  return { group, anchors, twigCenters };
}

export function makeTreeLights(anchors) {
  const cablePoints = [];
  const bulbs = [];
  const random = seededRandom(7929320);
  const branches = [...anchors.values()].filter(point => point.y < 2.12);
  for (let index = 0; index < 152; index++) {
    const progress = index / 151;
    const height = 0.42 + progress * 1.68;
    const angle = -0.75 + progress * 5.85 * FULL_TURN;
    const direction = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const idealRadius = 0.76 * (1 - progress) ** 0.86 + 0.044;
    const target = direction.clone().multiplyScalar(idealRadius).setY(height);
    let nearest = null;
    let distance = Infinity;
    for (const point of branches) {
      const pointDistance = target.distanceToSquared(point);
      if (pointDistance < distance) {
        nearest = point;
        distance = pointDistance;
      }
    }
    const point = target.lerp(nearest, 0.37).addScaledVector(direction, -0.014);
    point.y -= 0.015 + random() * 0.019;
    cablePoints.push(point);
    if (index % 2 === 0) bulbs.push(point.clone().addScaledVector(direction, 0.012).addScaledVector(UP, -0.006));
  }

  const cable = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePoints), 330, 0.00125, 4),
    new THREE.MeshStandardMaterial({ color: 0x28362b, roughness: 0.87 })
  );
  const material = new THREE.MeshStandardMaterial({
    color: 0xf0ba71, roughness: 0.28, emissive: 0xffb155, emissiveIntensity: 2.8
  });
  const lamp = new THREE.InstancedMesh(new THREE.SphereGeometry(0.006, 7, 5), material, bulbs.length);
  const matrix = new THREE.Matrix4();
  bulbs.forEach((bulb, index) => lamp.setMatrixAt(index, matrix.makeTranslation(bulb.x, bulb.y, bulb.z)));
  const glowTexture = makeTexture(64, 64, (ctx) => {
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
    glow.addColorStop(0, "rgba(255,239,194,0.9)");
    glow.addColorStop(0.22, "rgba(255,201,126,0.5)");
    glow.addColorStop(0.60, "rgba(242,148,55,0.085)");
    glow.addColorStop(1, "rgba(242,148,55,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
  });
  const points = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(bulbs),
    new THREE.PointsMaterial({
      size: 0.077, map: glowTexture, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.81, toneMapped: false
    })
  );
  const group = new THREE.Group();
  group.add(cable, lamp, points);
  return {
    group,
    setEnabled(enabled) {
      points.visible = enabled;
      material.emissiveIntensity = enabled ? 3.45 : 0;
      material.color.setHex(enabled ? 0xf0ba71 : 0x695548);
    }
  };
}
