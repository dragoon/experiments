import * as THREE from "three";
import { glow } from "./geometry.js?v=24";

function beam(preset) {
  // A tapered volume with a soft profile across the viewer's line of sight.
  const geometry = new THREE.CylinderGeometry(preset.beamRadius, 0.22, preset.beamLength, 32, 1, true);
  geometry.rotateZ(-Math.PI / 2);
  geometry.translate(preset.beamLength / 2, 0, 0);
  geometry.scale(1, 0.62, 1);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    uniforms: {
      tint: { value: new THREE.Color(preset.color).convertLinearToSRGB() },
      intensity: { value: 0 }
    },
    vertexShader: `
      varying float along;
      varying float edge;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        along = uv.y;
        edge = dot(normalize(normalMatrix * normal), normalize(p.xyz));
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying float along;
      varying float edge;
      uniform vec3 tint;
      uniform float intensity;
      void main() {
        float falloff = (1. - smoothstep(.06, 1., along)) / (1. + 3. * along);
        gl_FragColor = vec4(tint, intensity * falloff * smoothstep(0., .82, edge));
      }`
  });
  return new THREE.Mesh(geometry, material);
}

export function createLightRig(preset, lanternPosition) {
  const group = new THREE.Group();
  group.position.copy(lanternPosition);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.92, 12),
    new THREE.MeshBasicMaterial({ color: preset.coreColor }));
  group.add(lens);
  for (let i = -2; i <= 2; i++) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.035, 12),
      new THREE.MeshBasicMaterial({ color: preset.color }));
    ring.position.y = i * 0.155;
    group.add(ring);
  }
  const lamp = new THREE.PointLight(preset.color, preset.intensity * 1.6, 5);
  const halo = glow(preset.color, 5.8, 0.85);
  const streak = glow(preset.color, 1, 0.4);
  streak.scale.set(9, 0.34, 1);
  const shaft = beam(preset);
  group.add(shaft, lamp, halo, streak);
  if (preset.beamCount === 2) {
    const other = shaft.clone();
    other.rotation.y = Math.PI;
    group.add(other);
  }
  const sight = new THREE.Vector3();
  function update(angle, fog, camera) {
    group.rotation.y = angle;
    sight.copy(camera.position).sub(lanternPosition).normalize();
    const facing = Math.cos(angle) * sight.x - Math.sin(angle) * sight.z;
    const flare = Math.pow(preset.beamCount === 2 ? Math.abs(facing) : Math.max(0, facing), 36);
    halo.position.copy(sight).multiplyScalar(0.83);
    halo.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -angle);
    streak.position.copy(halo.position);
    halo.material.opacity = 0.72 + flare * 0.85 + fog * 0.26;
    streak.material.opacity = 0.25 + flare;
    shaft.material.uniforms.intensity.value = preset.beamOpacity * (1.2 + fog + preset.hazeBoost + flare);
  }
  return { group, update };
}
