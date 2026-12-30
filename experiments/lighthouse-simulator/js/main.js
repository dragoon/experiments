import { createAmbience } from "./ambience.js?v=41";
import { BODY_PRESETS, LIGHT_PRESETS } from "./config.js?v=28";
import { createControls } from "./controls.js?v=30";
import { createEnvironment } from "./environment.js?v=40";
import { createLighthouse, disposeObject } from "./lighthouseFactory.js?v=29";
import { createLightRig } from "./lightRig.js?v=30";
import { createSceneHost } from "./scene.js?v=33";
import { bakeOcclusion } from "./occlusion.js?v=29";

const host = createSceneHost({
  canvas: document.getElementById("lighthouse-scene"),
  fallback: document.getElementById("webgl-fallback")
});

if (host.available) {
  const state = {
    reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
    paused: false, time: 0, angle: -0.53
  };
  const environment = createEnvironment(host.scene, state.reduced, host.renderer);
  let tower, rig, light;

  function remove(object) {
    if (!object) return;
    host.scene.remove(object.group);
    disposeObject(object.group);
  }

  function setLightRig(key) {
    remove(rig);
    light = LIGHT_PRESETS[key];
    rig = createLightRig(light, tower.lanternPosition, environment.uniforms);
    environment.volume.attach(rig.group);
    host.scene.add(rig.group);
  }

  function setLighthouse(key, lightKey) {
    remove(tower);
    tower = createLighthouse(BODY_PRESETS[key], environment.uniforms);
    environment.volume.attach(tower.group);
    host.scene.add(tower.group);
    bakeOcclusion([environment.terrain, tower.body]);
    host.renderer.shadowMap.needsUpdate = true;
    setLightRig(lightKey);
  }

  createControls(state, host, setLighthouse, setLightRig, environment.setWeather);
  const ambience = createAmbience(state, environment.uniforms, host);
  let last = performance.now();
  function animate(now) {
    const delta = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (!state.paused) {
      state.time += delta;
      state.angle += delta * state.beamSpeed * light.sweepSpeed;
    }
    host.updateCamera(state.cameraMode, state.time);
    const fog = environment.update(state, light, host.camera, delta);
    rig.update(state.angle, fog, host.camera);
    environment.volume.render(host.camera);
    host.render();
    ambience();
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
