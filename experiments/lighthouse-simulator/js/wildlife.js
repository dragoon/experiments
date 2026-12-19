import * as THREE from "three";

// Bank and glide around the headland, with a short wingbeat every few seconds.
export function createGulls(scene) {
  const geo = new THREE.BufferGeometry();
  // Triangular wing sections keep a solid silhouette even when viewed edge-on.
  const shoulder = 0, tail = 1, belly = 2;
  const vertices = [
    0, .035, .09,    0, 0, -.16,    0, -.055, .03
  ];
  const faces = [];
  for (const side of [-1, 1]) {
    const elbow = vertices.length / 3;
    const joint = elbow + 1, underside = elbow + 2, tip = elbow + 3;
    vertices.push(
      side * .24, .10, .07,    side * .26, .063, -.04,
      side * .24, .05, .04,   side * .57, .02, -.12
    );
    faces.push(
      shoulder, tail, elbow,   elbow, joint, tail,
      tail, belly, joint,   joint, underside, belly,
      belly, shoulder, underside,   underside, elbow, shoulder,
      elbow, joint, tip,   joint, underside, tip,   underside, elbow, tip
    );
  }
  geo.setIndex(faces);
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  const material = new THREE.MeshBasicMaterial({ color: 0x252332, side: THREE.DoubleSide });
  const birds = Array.from({ length: 5 }, () => {
    const bird = new THREE.Mesh(geo.clone(), material);
    bird.scale.setScalar(1.35);
    scene.add(bird);
    return bird;
  });
  return (time, visible) => {
    material.visible = visible;
    if (!visible) return;
    birds.forEach((bird, i) => {
      const angle = -.69 + time * .119 + i * .13;
      const phase = time * 1.27 + i * 3.7;
      const flap = Math.pow(Math.max(0, Math.sin(phase)), 4) * Math.sin(time * 8.2 + i);
      bird.position.set(-12 + 12 * Math.sin(angle), 11.3 + Math.sin(i * 2.8) * 1.3 + Math.sin(phase * .33),
        -6 - 12 * Math.cos(angle) + Math.cos(i * 5.1) * 2.4);
      bird.rotation.set(.09 * Math.sin(phase), Math.PI / 2 - angle, .24 + .13 * Math.sin(phase * .39), "YXZ");
      const pos = bird.geometry.attributes.position;
      for (let v = 0; v < pos.count; v++) pos.setY(v, vertices[3*v+1] + Math.abs(pos.getX(v)) * flap * .52);
      pos.needsUpdate = true;
    });
  };
}
