import * as THREE from "three";

// Local visibility only. All distances are in scene units.
const cell = 0.09;
const reach = 0.9;
const steps = Math.round(reach / cell);
const directions = 48;

// Rasterize each triangle into a surface grid with sub-cell spacing.
function rasterize(position, indices, grid, width, layer) {
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone();
  const start = a.clone(), end = a.clone(), point = a.clone();
  for (let i = 0; i < indices.length; i += 3) {
    a.fromBufferAttribute(position, indices[i]);
    b.fromBufferAttribute(position, indices[i + 1]);
    c.fromBufferAttribute(position, indices[i + 2]);
    const rows = Math.max(1, Math.ceil(Math.max(a.distanceTo(c), b.distanceTo(c)) * 1.5));
    for (let j = 0; j <= rows; j++) {
      start.lerpVectors(a, c, j / rows);
      end.lerpVectors(b, c, j / rows);
      const cols = Math.max(1, Math.ceil(start.distanceTo(end) * 1.5));
      for (let k = 0; k <= cols; k++) {
        point.lerpVectors(start, end, k / cols);
        grid[Math.round(point.x) + Math.round(point.y) * width + Math.round(point.z) * layer] = 1;
      }
    }
  }
}

// The coast and tower share a grid so that each can shade the other.
// Only the normalized byte per vertex survives the bake.
export function bakeOcclusion(meshes) {
  const bounds = new THREE.Box3();
  for (const mesh of meshes) {
    mesh.updateWorldMatrix(true, false);
    bounds.expandByObject(mesh);
  }
  bounds.expandByScalar(reach + 3 * cell);
  const size = bounds.getSize(new THREE.Vector3()).divideScalar(cell).ceil().addScalar(1);
  const width = size.x, layer = width * size.y;
  const grid = new Uint8Array(layer * size.z);
  const geometry = meshes.map(mesh => {
    const position = mesh.geometry.attributes.position.clone().applyMatrix4(mesh.matrixWorld);
    const normal = mesh.geometry.attributes.normal.clone().transformDirection(mesh.matrixWorld);
    const p = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).sub(bounds.min).divideScalar(cell);
      position.setXYZ(i, p.x, p.y, p.z);
    }
    rasterize(position, mesh.geometry.index.array, grid, width, layer);
    return { geo: mesh.geometry, position, normal };
  });

  // Evenly distributed directions on the sphere, shared by every vertex.
  const rays = Array.from({ length: directions }, (_, i) => {
    const y = 1 - (2 * i + 1) / directions;
    const r = Math.sqrt(1 - y * y), angle = i * Math.PI * (3 - Math.sqrt(5));
    const dir = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
    const offsets = Int32Array.from({ length: steps }, (_, j) => {
      const t = j + 1;
      return Math.round(dir.x * t) + width * Math.round(dir.y * t) + layer * Math.round(dir.z * t);
    });
    return { dir, offsets };
  });

  const p = new THREE.Vector3(), n = p.clone();
  for (const { geo, position, normal } of geometry) {
    // Reuse the coast buffer when a different tower is selected.
    const visibility = geo.getAttribute("skyVisibility") ??
      new THREE.BufferAttribute(new Uint8Array(position.count), 1, true);
    for (let i = 0; i < position.count; i++) {
      n.fromBufferAttribute(normal, i);
      // Offset away from the face to avoid self-shadowing on the voxel grid.
      p.fromBufferAttribute(position, i).addScaledVector(n, 1.45).round();
      const origin = p.x + p.y * width + p.z * layer;
      let blocked = 0;
      for (const { dir, offsets } of rays) {
        const weight = n.dot(dir);
        if (weight <= 0) continue;
        for (let j = 0; j < steps; j++) {
          if (grid[origin + offsets[j]]) {
            blocked += weight * (1 - j / steps);
            break;
          }
        }
      }
      // The integral of cosine over the hemisphere is pi out of 4*pi.
      visibility.array[i] = Math.round(255 * (1 - Math.min(1, 4 * blocked / directions)));
    }
    visibility.needsUpdate = true;
    geo.setAttribute("skyVisibility", visibility);
  }
}
