import * as THREE from "three";
import { builder } from "./geometry.js?v=29";
import { bakeOcclusion } from "./occlusion.js?v=29";
import { weatheredMaterial } from "./surfaces.js?v=29";
import { waterHeight } from "./waves.js?v=33";

const bowCleat = [-.78, .325, -.19], sternCleat = [.85, .295, -.26];

function hull(solid) {
  // Cross sections from the raised bow to the transom, mirrored along the keel.
  const side = [[-1.04, 0, .115], [-.78, .21, .065], [-.43, .36, .022],
    [0, .405, 0], [.5, .38, .012], [.91, .28, .035]];
  const outline = side.concat(side.slice(1).reverse().map(([x, z, rise]) => [x, -z, rise]));
  const ring = (y, length, width, curve = 1) =>
    outline.map(([x, z, rise]) => [x * length, y + rise * curve, z * width]);
  let lower = ring(-.2, .76, .48);
  function strip(color, upper) {
    const vertices = [];
    for (let i = 0; i < outline.length; i++) {
      const j = (i + 1) % outline.length;
      vertices.push(...lower[i], ...lower[j], ...upper[i], ...upper[i], ...lower[j], ...upper[j]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    solid.add(geo, color, 0, 0, 0);
    lower = upper;
  }
  strip(0x23434a, ring(.025, .92, .81));
  strip(0xe6d3ad, ring(.175, .99, .98));
  strip(0x753c22, ring(.23, 1, 1));
  strip(0xd08a4e, ring(.23, .94, .87));
  strip(0x975932, ring(.05, .85, .69, 0));
  const floor = new THREE.Shape(lower.map(([x, , z]) => new THREE.Vector2(x, -z)));
  solid.add(new THREE.ShapeGeometry(floor), 0x683c29, 0, .05, 0, 1, 1, 1, new THREE.Euler(-Math.PI / 2, 0, 0));
}

function benchesAndOars(solid) {
  solid.box(0xd89251, -.36, .17, 0, .17, .045, .635);
  solid.box(0xd89251, .37, .17, 0, .17, .045, .66);
  // Stow the oars on the seats with their blades at opposite ends.
  for (const side of [-1, 1]) {
    const z = side * .1;
    solid.rod(0xe4af6d, [-.72 * side, .211, z], [.52 * side, .211, z], .019);
    solid.box(0xb66a33, .63 * side, .211, z, .34, .035, .112);
    solid.rod(0x5a3526, [-.73 * side, .211, z], [-.62 * side, .211, z], .024);
  }
  for (const cleat of [bowCleat, sternCleat]) solid.box(0x352c26, ...cleat, .095, .055, .045);
}

// The pier end stays fixed while the cleat moves in all three axes.
function mooring(scene, boat, postX, cleat) {
  const start = new THREE.Vector3(postX, .96, 6.64);
  const end = new THREE.Vector3(), point = end.clone(), previous = end.clone();
  const up = new THREE.Vector3(0, 1, 0), direction = up.clone();
  const segment = new THREE.Object3D();
  const line = new THREE.InstancedMesh(new THREE.CylinderGeometry(.015, .015, 1, 5),
    new THREE.MeshLambertMaterial({ color: 0xe6b773 }), 6);
  line.frustumCulled = false;
  scene.add(line);
  return () => {
    end.fromArray(cleat).applyMatrix4(boat.matrix);
    const sag = Math.max(.02, .18 - .15 * (start.y - end.y) ** 2);
    previous.copy(start);
    for (let i = 1; i <= line.count; i++) {
      const t = i / line.count;
      point.lerpVectors(start, end, t);
      point.y -= 4 * t * (1 - t) * sag;
      segment.position.lerpVectors(previous, point, .5);
      segment.scale.y = direction.subVectors(point, previous).length() + .004;
      segment.quaternion.setFromUnitVectors(up, direction.normalize());
      segment.updateMatrix();
      line.setMatrixAt(i - 1, segment.matrix);
      previous.copy(point);
    }
    line.instanceMatrix.needsUpdate = true;
  };
}

export function createRowboat(scene, u) {
  const solid = builder(.72);
  hull(solid);
  benchesAndOars(solid);
  const boat = solid.mesh(weatheredMaterial(u));
  boat.castShadow = false; // The static shadow map would leave a frozen silhouette.
  bakeOcclusion([boat]);
  boat.name = "Rowboat";
  scene.add(boat);
  const bowLine = mooring(scene, boat, -6.1, bowCleat);
  const sternLine = mooring(scene, boat, -4.3, sternCleat);

  function update() {
    const t = u.time.value, swell = u.swell.value, storm = u.storm.value;
    const x = -5.2 + swell * .23 * Math.sin(t * .72);
    const z = 7.66 + swell * .19 * Math.cos(t * .91);
    const yaw = .08 + swell * .13 * Math.sin(t * .57);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    // Average over the waterline so short chop doesn't roll the whole boat.
    const sample = (dx, dz) => waterHeight(x + dx * c + dz * s, z - dx * s + dz * c, t, swell, storm);
    const bow = sample(-.72, 0), stern = sample(.72, 0);
    const near = sample(0, .31), far = sample(0, -.31);
    const height = (bow + stern + near + far + 2 * sample(0, 0)) / 6;
    boat.position.set(x, height, z);
    boat.rotation.set(.72 * Math.atan2(far - near, .62), yaw, .92 * Math.atan2(stern - bow, 1.44), "YXZ");
    boat.updateMatrix();
    bowLine();
    sternLine();
  }
  return { matrix: boat.matrix, update };
}
