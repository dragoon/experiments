import * as THREE from "three";
import { fogLookup } from "./volumeFog.js?v=30";
import { glow, seededRandom } from "./geometry.js?v=29";

function precipitation(u, snow, random) {
  const count = snow ? 3500 : 9800;
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry());
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = random();
  geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...u, amount: snow ? u.snow : u.rain },
    defines: snow ? { SNOW: 1 } : {},
    vertexShader: `
      attribute vec4 seed;
      uniform float time, wind, amount;
      varying float alpha;
      varying vec2 local;
      void main() {
        local = uv - .5;
        vec3 span = vec3(52.,26.,52.);
        vec3 pos = seed.xyz * span;
        float rate = .75 + seed.w * .5;
        #ifdef SNOW
          vec3 velocity = vec3(1.4,-1.65,.2);
          pos.xz += vec2(sin(seed.z*70.+time),cos(seed.y*80.+time*1.3))*.54;
          pos += velocity * time * rate;
          vec2 size = vec2(.034 + .047 * seed.w);
        #else
          vec3 velocity = vec3(4.7*amount,-13.,2.);
          pos += vec3(1.9*wind,velocity.y*time,2.*time) * rate;
          vec2 size = vec2(.016,.31+seed.w*.31);
        #endif
        pos = mod(pos - cameraPosition, span) - span*.5 + cameraPosition;
        vec4 view = viewMatrix * vec4(pos,1.);
        float depth = -view.z;
        alpha = amount * smoothstep(1.2,5.,depth) * (1.-smoothstep(18.,26.,depth)) * smoothstep(0.,.7,pos.y);
        vec2 axis = normalize((viewMatrix * vec4(velocity,0.)).xy + .0001);
        view.xy += position.y*size.y*axis + position.x*size.x*vec2(axis.y,-axis.x);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: fogLookup + `
      uniform float flash;
      varying float alpha;
      varying vec2 local;
      void main() {
        #ifdef SNOW
          float intensity = .9 * (1.-smoothstep(.17,.5,length(local)));
        #else
          float intensity = (.36+flash*.3) * (1.-smoothstep(.05,.5,abs(local.y)));
        #endif
        gl_FragColor = vec4(.86,.93,1.,alpha * intensity * fogAt(1. / gl_FragCoord.w).a);
      }`
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

function fogBanks(u) {
  const material = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 world;
      void main() {
        vUv = uv;
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      uniform float fog, wind, flash;
      uniform vec3 haze;
      varying vec2 vUv;
      varying vec3 world;
      void main() {
        float phase = dot(world.xz,vec2(.48,.32))-wind*.46;
        float roll = sin(phase) + .6*sin(phase*2.2+world.y) + .32*cos(phase*4.);
        float height = (vUv.y - .43 - roll*.044) * 5.;
        float alpha = exp(-height*height) * (.43+.085*roll) * fog*fog;
        alpha *= smoothstep(0.,.19,min(vUv.x,1.-vUv.x));
        gl_FragColor = vec4(haze + .27*flash, alpha);
      }`
  });
  const group = new THREE.Group();
  for (const [x,y,z,w,h] of [[0,2,-14,108,14],[0,2,-3,76,9],[1,1.3,8,62,6],[0,1.2,14,54,5]]) {
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(w,h), material);
    bank.position.set(x,y,z);
    group.add(bank);
  }
  return group;
}

function lightning(random) {
  const vertices = [];
  function branch(x, y, dx, length, steps) {
    for (let i = 0; i < steps; i++) {
      vertices.push(x, y, 0);
      x += dx + (random() - .5) * 1.32;
      y -= length / steps;
      vertices.push(x, y, 0);
      if (steps > 15 && random() < 0.11) branch(x, y, random() - 0.5, 4, 10);
    }
  }
  branch(0, 19, -0.09, 20, 36);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  return new THREE.LineSegments(geom, new THREE.LineBasicMaterial({ color: 0xe5efff, fog: false, transparent: true }));
}

function chimneySmoke(scene) {
  const puff = glow(0xcfbbc1, 1, .25);
  const particles = Array.from({ length: 22 }, () => {
    const particle = new THREE.Sprite(puff.material.clone());
    particle.material.blending = THREE.NormalBlending;
    scene.add(particle);
    return particle;
  });
  return (time, speed) => {
    particles.forEach((p, i) => {
      const age = (time * .16 + i / particles.length) % 1;
      const drift = age * age * speed;
      p.position.set(-2.17 + .42*age + 2.5*drift + age*.22*Math.sin(i*4 + time),
        4.8 + age * (2.8 - .4 * speed), -.16 + .65*age);
      p.scale.setScalar(.38 + age * 1.35);
      p.material.opacity = .21 * (1 - age) * Math.min(1, age * 16);
    });
  };
}

export function createAtmosphere(scene, u, reduced) {
  const random = seededRandom(399);
  const rain = precipitation(u, false, random);
  const snow = precipitation(u, true, random);
  const banks = fogBanks(u);
  const bolt = lightning(random);
  const smoke = chimneySmoke(scene);
  scene.add(rain, snow, banks, bolt);
  let nextStrike = 1.35, life = 0;
  function update(camera, dt) {
    smoke(u.time.value, u.speed.value);
    rain.visible = u.rain.value > .01;
    snow.visible = u.snow.value > .01;
    banks.visible = !u.volumeAmount.value && u.fog.value > .001;
    banks.rotation.y = Math.atan2(camera.position.x, camera.position.z);
    if (!reduced && u.storm.value > 0.55) {
      nextStrike -= dt;
      if (nextStrike <= 0) {
        nextStrike = 5 + random() * 7;
        life = .68;
        bolt.position.set(random() < .5 ? -30 : 3, 0, -31);
        bolt.scale.x = random() < .5 ? -1 : 1;
        u.flashPosition.value.set(bolt.position.x, 13, bolt.position.z).sub(camera.position).normalize();
      }
    }
    life = Math.max(0,life-dt);
    u.flash.value = u.storm.value * Math.pow(life / .68, 3);
    bolt.visible = u.flash.value > .05;
    bolt.material.opacity = Math.min(1, u.flash.value*2);
  }
  return { update };
}
