import { SCENE_CONFIG } from "./config.js?v=28";

export function createControls(state, host, setLighthouse, setLightRig, setWeather) {
  const body = document.getElementById("body-preset");
  const light = document.getElementById("light-preset");
  const speed = document.getElementById("beam-speed");
  const fog = document.getElementById("fog-amount");
  const fogStyle = document.getElementById("fog-style");
  const pause = document.getElementById("pause-toggle");
  const toggle = document.getElementById("settings");
  const panel = document.getElementById("panel");

  function showPanel(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  }
  toggle.onclick = () => showPanel(panel.hidden);
  document.addEventListener("pointerdown", event => {
    if (!panel.contains(event.target) && !toggle.contains(event.target)) showPanel(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.hidden) {
      showPanel(false);
      toggle.focus();
    }
  });

  function group(key, value, onChange) {
    const buttons = document.querySelectorAll(`[data-${key}]`);
    function select(next) {
      buttons.forEach(button => {
        button.setAttribute("aria-pressed", String(button.getAttribute(`data-${key}`) === next));
      });
      onChange(next);
    }
    buttons.forEach(button => button.onclick = () => select(button.getAttribute(`data-${key}`)));
    select(value);
  }

  body.value = SCENE_CONFIG.defaultBody;
  light.value = SCENE_CONFIG.defaultLight;
  body.onchange = () => setLighthouse(body.value, light.value);
  light.onchange = () => setLightRig(light.value);
  body.onchange();
  if (state.reduced) speed.value = SCENE_CONFIG.reducedMotionSpeed;
  speed.oninput = () => state.beamSpeed = Number(speed.value);
  speed.oninput();
  fogStyle.onchange = () => state.volumetric = fogStyle.value === "volume";
  fogStyle.onchange();
  fog.oninput = () => state.fogAmount = Number(fog.value);
  group("weather", "sunset", key => {
    fog.value = setWeather(key, state.paused || state.reduced);
    fog.oninput();
  });
  group("camera-mode", state.reduced ? "fixed" : "drift", mode => {
    state.cameraMode = mode;
    host.setCameraMode(mode);
  });
  pause.onclick = () => {
    state.paused = !state.paused;
    pause.title = state.paused ? "Resume" : "Pause";
    pause.setAttribute("aria-label", pause.title);
    pause.setAttribute("aria-pressed", String(state.paused));
  };
}
