import * as THREE from "three";

export function seededRandom(seed) {
  return () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
}

// Bake the small, static props into one flat-shaded mesh per material.
export function builder(roughness) {
  const positions = [], colors = [], finishes = [], indices = [];
  const matrix = new THREE.Matrix4();
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone();
  const tint = new THREE.Color();
  const cube = new THREE.BoxGeometry();

  function vertex(point) {
    positions.push(point.x, point.y, point.z);
    colors.push(tint.r, tint.g, tint.b);
    if (roughness !== undefined) finishes.push(roughness);
    return positions.length / 3 - 1;
  }

  // Subdivide only within each original face. The added samples share
  // indices, but neither normals nor visibility blend across hard edges.
  function triangle(i, j, k) {
    a.fromArray(positions, 3 * i);
    b.fromArray(positions, 3 * j);
    c.fromArray(positions, 3 * k);
    const ab = a.distanceToSquared(b), bc = b.distanceToSquared(c), ca = c.distanceToSquared(a);
    if (Math.max(ab, bc, ca) <= 0.7 ** 2) {
      indices.push(i, j, k);
      return;
    }
    // Bisect the longest edge.
    if (bc > ab && bc >= ca) [i, j, k] = [j, k, i];
    else if (ca > ab) [i, j, k] = [k, i, j];
    const mid = vertex(a.fromArray(positions, 3 * i).lerp(b.fromArray(positions, 3 * j), 0.5));
    triangle(i, mid, k);
    triangle(mid, j, k);
  }

  function add(geometry, color, x, y, z, sx = 1, sy = 1, sz = 1, rotation = new THREE.Euler()) {
    matrix.makeRotationFromEuler(rotation);
    matrix.scale(a.set(sx, sy, sz));
    matrix.setPosition(x, y, z);
    tint.set(color);
    const { index, attributes: { position } } = geometry;
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i++) {
      const v = vertex(a.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix));
      if (roughness !== undefined && i % 3 === 2) triangle(v - 2, v - 1, v);
    }
  }

  function box(color, x, y, z, w, h, d, yaw = 0, roll = 0) {
    add(cube, color, x, y, z, w, h, d, new THREE.Euler(0, yaw, roll, "YXZ"));
  }

  function rod(color, a, b, radius, sides = 6) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const dir = end.clone().sub(start);
    const center = start.lerp(end, 0.5);
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    add(new THREE.CylinderGeometry(radius, radius, dir.length(), sides), color,
      center.x, center.y, center.z, 1, 1, 1, new THREE.Euler().setFromQuaternion(rotation));
  }

  function mesh(material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    if (finishes.length) {
      geo.setIndex(indices);
      geo.setAttribute("dryRoughness", new THREE.Float32BufferAttribute(finishes, 1));
    }
    geo.computeVertexNormals();
    const result = new THREE.Mesh(geo, material);
    result.castShadow = result.receiveShadow = material.isMeshStandardMaterial;
    return result;
  }
  return { add, box, rod, mesh, setRoughness(value) { roughness = value; } };
}

export function glow(color, size, opacity) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, alpha] of [[0, 1], [0.13, 0.55], [0.35, 0.2], [0.65, 0.055], [1, 0]]) {
    gradient.addColorStop(at, `rgba(255,255,255,${alpha})`);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(canvas), color, opacity,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false
  }));
  sprite.scale.setScalar(size);
  sprite.renderOrder = 3;
  return sprite;
}
