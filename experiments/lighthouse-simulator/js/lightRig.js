import * as THREE from "three";
import { mistField, fogLookup } from "./volumeFog.js?v=30";
import { glow } from "./geometry.js?v=29";

function beam(preset, { noiseVolume, wind, fog, storm, fogAtlas, volumeAmount, sliceSize, inverseViewport }) {
  const { beamLength: length, beamRadius: radius } = preset;
  const aperture = 0.22, aspect = 0.62;
  // Closed back faces supply the far end of each ray, even when viewed head-on.
  const geometry = new THREE.CylinderGeometry(radius, aperture, length, 32);
  geometry.rotateZ(-Math.PI / 2);
  geometry.translate(length / 2, 0, 0);
  geometry.scale(1, aspect, 1);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    uniforms: {
      noiseVolume, wind, fog, storm, fogAtlas, volumeAmount, sliceSize, inverseViewport,
      beamLength: { value: length },
      aperture: { value: aperture },
      spread: { value: (radius - aperture) / length },
      aspect: { value: aspect },
      tint: { value: new THREE.Color(preset.color).convertLinearToSRGB() },
      intensity: { value: 0 }
    },
    vertexShader: `
      varying vec3 local, world, toEye;
      void main() {
        local = position;
        world = (modelMatrix * vec4(position, 1.)).xyz;
        toEye = (cameraPosition - world) * mat3(modelMatrix);
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: mistField + fogLookup + `
      varying vec3 local, world, toEye;
      uniform vec3 tint;
      uniform float intensity, beamLength, aperture, spread, aspect;

      // Starting inside the cone, clip the segment to the end caps and the
      // positive root of |p.yz + t*d.yz|² = (radius + t*spread*d.x)².
      float pathLength(vec3 p, vec3 d) {
        float limit = 1.;
        if (d.x > .0001) limit = min(limit, (beamLength - p.x) / d.x);
        if (d.x < -.0001) limit = min(limit, -p.x / d.x);
        float r = aperture + spread * p.x;
        float dr = spread * d.x;
        float a = dot(d.yz, d.yz) - dr * dr;
        float b = dot(p.yz, d.yz) - r * dr;
        float c = min(0., dot(p.yz, p.yz) - r * r);
        float root = sqrt(max(0., b*b - a*c));
        if (b > 0.) limit = min(limit, -c / (b + root));
        else if (a > .00001) limit = min(limit, (root - b) / a);
        return max(0., limit);
      }

      void main() {
        vec3 scale = vec3(1., 1. / aspect, 1.);
        vec3 p = local * scale, d = toEye * scale;
        float span = pathLength(p, d);
        vec3 drift = vec3(wind * .62, 0., wind * .12);
        const int steps = 8;
        float light = 0.;
        for (int i = 0; i < steps; i++) {
          float t = (float(i) + .5) * span / float(steps);
          vec3 samplePos = p + t * d;
          float radius = aperture + spread * samplePos.x;
          float radial = length(samplePos.yz) / radius;
          float along = samplePos.x / beamLength;
          float profile = (1. - smoothstep(.34, 1., radial)) * (1. - smoothstep(.12, 1., along));
          // Mist drifts through both sweeps in world space, independent of lamp rotation.
          vec3 uv = (mix(world, cameraPosition, t) - drift) * vec3(.58, 1.35, .58) / 32.;
          float mist = .67 * texture(noiseVolume, uv).r + .33 * texture(noiseVolume, uv * 2.8).r;
          float density = 1. + (mist - .5) * (2.25 + .85 * fog);
          if (volumeAmount > 0.) {
            float pockets = mistField(mix(world, cameraPosition, t));
            density = mix(density, .45 * density + .24 + min(1.4, 2.9 * pockets), volumeAmount);
          }
          light += profile * max(.12, density) / (radius * (1. + 2.7 * along));
        }
        float depth = light * span * length(toEye) / float(steps);
        float transmission = fogAt((1. - .5 * span) / gl_FragCoord.w).a;
        gl_FragColor = vec4(tint, transmission * (1. - exp(-intensity * depth)));
      }`
  });
  return new THREE.Mesh(geometry, material);
}

export function createLightRig(preset, lanternPosition, uniforms) {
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
  const shaft = beam(preset, uniforms);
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
