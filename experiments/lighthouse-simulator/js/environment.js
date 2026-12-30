import * as THREE from "three";
import { createVolumeFog } from "./volumeFog.js?v=30";
import { createGulls } from "./wildlife.js?v=26";
import { createCoast } from "./coast.js?v=32";
import { createOcean, createSky } from "./seaSky.js?v=34";
import { createRowboat } from "./rowboat.js?v=34";
import { createAtmosphere } from "./weather.js?v=30";
import { seededRandom } from "./geometry.js?v=29";

// One tileable field for wind-blown mist and world-locked surface detail.
function createNoiseVolume() {
  const size = 32;
  const random = seededRandom(5293);
  const data = Uint8Array.from({ length: size ** 3 }, () => random() * 256);
  const texture = new THREE.Data3DTexture(data, size, size, size);
  texture.format = THREE.RedFormat;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

const presets = {
  sunset: {
    zenith: 0x233964, horizon: 0xff995f, haze: 0xc07d78, clouds: 0x594867,
    lightColor: 0xff8931, sea: 0x0b4d64, key: 0xffb574, fill: 0xb1b6ec,
    power: 3.4, ambient: 1.85, fog: 0.32, cover: 0.38, sunlight: 1, swell: 0.19, speed: 0.65
  },
  night: {
    zenith: 0x07102d, horizon: 0x497499, haze: 0x35527b, clouds: 0x17264c,
    lightColor: 0x92cdff, sea: 0x07213c, key: 0x83bcff, fill: 0x7b92ca,
    power: 1.55, ambient: 0.95, fog: 0.22, cover: 0.07, sunlight: 0.87, swell: 0.14, speed: 0.36, night: 1
  },
  fog: {
    zenith: 0x687b8e, horizon: 0xd2d1bd, haze: 0xb3c3bf, clouds: 0x859594,
    lightColor: 0xffebbf, sea: 0x30555b, key: 0xffe3b4, fill: 0xdce9eb,
    power: 0.61, ambient: 1.6, fog: 0.96, cover: 0.58, sunlight: 0.24, swell: 0.095, speed: 0.42
  },
  rain: {
    zenith: 0x27394d, horizon: 0xacc0bc, haze: 0x7995a2, clouds: 0x354654,
    lightColor: 0xa0c4da, sea: 0x143746, key: 0x97bacc, fill: 0xadc3da,
    power: 1.32, ambient: 1.34, fog: 0.58, cover: 0.75, sunlight: 0.07, swell: 0.32, speed: 1.65, rain: 0.56
  },
  storm: {
    zenith: 0x101325, horizon: 0x627888, haze: 0x40546c, clouds: 0x171e35,
    lightColor: 0xa7b7ff, sea: 0x0c2433, key: 0xa2b3fb, fill: 0x8ea0c7,
    power: 1.1, ambient: 0.91, fog: 0.40, cover: 0.96, sunlight: 0, swell: 0.62, speed: 3.1, rain: 1, storm: 1
  },
  snow: {
    zenith: 0x626e91, horizon: 0xf3cfbd, haze: 0xa8b3cf, clouds: 0x8285a0,
    lightColor: 0xffdec3, sea: 0x25405b, key: 0xffdec5, fill: 0xb4c9f4,
    power: 1.7, ambient: 1.77, fog: 0.62, cover: 0.68, sunlight: 0.46, swell: 0.16, speed: 0.84, snow: 1
  }
};

export function createEnvironment(scene, reduced, renderer) {
  const colors = ["zenith", "horizon", "haze", "clouds", "lightColor", "sea", "key", "fill"];
  const factors = ["power", "ambient", "fog", "cover", "sunlight", "swell", "speed", "night", "rain", "storm", "snow"];
  const u = { noiseVolume: { value: createNoiseVolume() } }, target = {};
  for (const key of [...factors, "time", "wind", "flash", "angle", "beamCount", "volumeAmount"]) u[key] = { value: 0 };
  for (const key of [...colors, "beacon"]) u[key] = { value: new THREE.Color() };
  u.flashPosition = { value: new THREE.Vector3() };
  let snap = true;
  function setWeather(name, immediate) {
    const preset = presets[name];
    for (const key of colors) target[key] = new THREE.Color(preset[key]).convertLinearToSRGB();
    for (const key of factors) target[key] = preset[key] ?? 0;
    snap = immediate || !u.time.value;
    return preset.fog;
  }

  const sun = new THREE.DirectionalLight();
  sun.position.set(-18, 12, -6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 16, bottom: -10, near: 0.1, far: 55 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.00027;
  const skyLight = new THREE.HemisphereLight(0xffffff, 0x686689);
  const { shore, terrain } = createCoast(scene, u);
  const boat = createRowboat(scene, u);
  const volume = createVolumeFog(renderer, scene, u);
  const atmosphere = createAtmosphere(scene, u, reduced);
  const gulls = createGulls(scene);
  scene.fog = new THREE.Fog(0x8799a4, 25, 110);
  scene.add(sun, skyLight, createSky(u), createOcean(u, shore, boat));
  volume.attach(scene);

  function update(state, light, camera, delta) {
    const dt = state.paused ? 0 : delta;
    const fade = snap ? 1 : 1 - Math.exp(-dt * 3.6);
    snap = false;
    if (state.paused && target.fog !== state.fogAmount) u.fog.value = state.fogAmount;
    target.fog = state.fogAmount;
    for (const key of colors) u[key].value.lerp(target[key], fade);
    for (const key of factors) u[key].value = THREE.MathUtils.lerp(u[key].value, target[key], fade);
    u.wind.value += dt * u.speed.value;
    u.time.value = state.time;
    u.angle.value = state.angle;
    u.beamCount.value = light.beamCount;
    u.beacon.value.setHex(light.color).convertLinearToSRGB();
    const fog = u.fog.value;
    const amount = state.volumetric ? THREE.MathUtils.smoothstep(fog, 0, .22) : 0;
    u.volumeAmount.value = amount;
    atmosphere.update(camera, dt);
    boat.update();
    gulls(state.time, u.night.value + u.storm.value < .5);

    // Keep a far horizon beyond the local volume.
    scene.fog.near = 29 - (18 - 10 * amount) * fog * fog;
    scene.fog.far = 124 - (83 - 19 * amount) * fog;
    scene.fog.color.copy(u.haze.value).convertSRGBToLinear().addScalar(u.flash.value * 0.27);
    sun.color.copy(u.key.value).convertSRGBToLinear();
    sun.intensity = u.power.value + u.flash.value * 5;
    skyLight.color.copy(u.fill.value).convertSRGBToLinear();
    skyLight.intensity = u.ambient.value + u.flash.value * 2.7;
    return fog;
  }
  return { setWeather, update, uniforms: u, terrain, volume };
}
