import * as THREE from "three";
import { createFlight } from "./gulls.js?v=36";

const { lerp } = THREE.MathUtils;

// One continuous outline from tail to bill. The same five silhouettes fly and perch.
function gull(material) {
  const geo = new THREE.BufferGeometry();
  const points = [], colors = [], indices = [];
  const ink = new THREE.Color(0x221f2c), slate = new THREE.Color(0x6a6370);
  function vertex(x, y, z, light) {
    points.push(x, y, z);
    colors.push(...ink.clone().lerp(slate, light).toArray());
  }
  // Distance along the body, half width, underside and upper contour.
  const profile = [
    [-.24, .046, .028, .042], [-.13, .048, -.017, .04],
    [-.046, .067, -.067, .054], [.026, .07, -.078, .056],
    [.077, .061, -.054, .075], [.105, .05, -.008, .11],
    [.142, .045, .024, .114], [.169, .03, .04, .088], [.24, 0, .051, .052]
  ];
  for (const [z, width, bottom, top] of profile) {
    const start = points.length / 3;
    for (let j = 0; j < 8; j++) {
      const angle = j * Math.PI / 4;
      const h = .5 + .5 * Math.cos(angle);
      vertex(width * Math.sin(angle), lerp(bottom, top, h), z, .63 * h ** 4);
      if (start) {
        const a = start + j, b = start + (j + 1) % 8;
        indices.push(a - 8, b - 8, a, b - 8, b, a);
      }
    }
  }
  const first = points.length / 3, steps = 12;
  for (let i = 0; i <= steps; i++) {
    const light = .8 * (1 - i / steps);
    for (let side = 0; side < 2; side++) {
      const k = points.length / 3;
      vertex(0, 0, 0, light);
      vertex(0, 0, 0, .14 * light);
      if (i) indices.push(k - 4, k - 3, k, k, k - 3, k + 1);
    }
  }
  const pos = new THREE.Float32BufferAttribute(points, 3);
  geo.setAttribute("position", pos);
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), .8);
  const bird = new THREE.Mesh(geo, material);

  function pose(beat, fold, lag) {
    // Tuck the head into the flight silhouette, then sit upright on the post.
    for (let i = 0; i < first; i++) {
      const z = points[i * 3 + 2];
      const neck = THREE.MathUtils.smoothstep(z, .05, .17);
      const y = points[i * 3 + 1];
      pos.setY(i, lerp(.7 * y - .044 * neck, y, fold));
    }
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      // A long bowed leading edge, with the tips lagging behind each stroke.
      const arc = Math.sin(Math.PI * s);
      const angle = beat - lag * s;
      const x = lerp(.04 + .66 * s * Math.cos(angle), .045 + .029 * arc, fold);
      const y = lerp(.024 + .118 * arc - .046 * s + .66 * s * Math.sin(angle),
        .018 + .028 * arc, fold);
      const z = lerp(.078 + .042 * arc - .205 * s * s, .066 - .31 * s, fold);
      const chord = (1 - s ** 1.6) * (1 - .85 * fold);
      const k = first + i * 4;
      for (let j = 0; j < 2; j++) {
        const edge = k + 2 * j;
        pos.setXYZ(edge, j ? x : -x, y, z);
        pos.setXYZ(edge + 1, j ? x : -x, y - .053 * (1 - s), z - .166 * chord);
      }
    }
    pos.needsUpdate = true;
  }
  return { bird, pose };
}

export function createGulls(scene) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const flock = Array.from({ length: 5 }, (_, i) => {
    const { bird, pose } = gull(material);
    bird.name = i < 2 ? "Pier gull " + (i + 1) : "Gull " + (i + 1);
    scene.add(bird);
    return createFlight(bird, pose, i);
  });
  return (time, visible) => {
    material.visible = visible;
    if (visible) for (const fly of flock) fly(time);
  };
}
