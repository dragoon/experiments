import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const BOX = new THREE.BoxGeometry(1, 1, 1);

export function material(color, properties = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...properties });
}

export function box(parent, width, height, depth, x, y, z, surface, shadow = false) {
  const mesh = new THREE.Mesh(BOX, surface);
  mesh.scale.set(width, height, depth);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function softBox(parent, size, position, surface, radius) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 4, radius), surface);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
