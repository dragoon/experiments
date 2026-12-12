import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { SCENE_CONFIG } from "./config.js?v=24";

export function createSceneHost({ canvas, fallback }) {
  const context = canvas.getContext("webgl2", { antialias: true, powerPreference: "high-performance" });
  if (!context) {
    fallback.hidden = false;
    return { available: false };
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(SCENE_CONFIG.camera.fov, 1, 0.12, 380);
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Only the tower and static landscape cast shadows.
  renderer.shadowMap.autoUpdate = false;
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 9;
  controls.maxDistance = 46;
  controls.maxPolarAngle = Math.PI * 0.52;
  controls.enabled = false;
  const target = new THREE.Vector3();
  const base = new THREE.Vector3();

  function updateCamera(mode, time) {
    if (controls.enabled) {
      controls.update();
      return;
    }
    camera.position.copy(base);
    if (mode === "drift") {
      camera.position.x += Math.sin(time * 0.065) * 1.65;
      camera.position.y += Math.sin(time * 0.08) * 0.26;
      camera.position.z += Math.sin(time * 0.054) * 0.54;
    }
    camera.lookAt(target);
  }

  function resize() {
    const width = window.innerWidth;
    const height = Math.max(1, window.innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(3600000 / (width * height))));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    target.copy(SCENE_CONFIG.camera.target);
    base.copy(SCENE_CONFIG.camera.fixed);
    // Turn toward the sun on tall screens and leave room for the shoreline.
    const portrait = THREE.MathUtils.smoothstep(1 - camera.aspect, 0, 0.56);
    target.x += 0.65 * portrait;
    base.x += 5.4 * portrait;
    base.y += 1.9 * portrait;
    camera.fov = SCENE_CONFIG.camera.fov + 7 * portrait;
    camera.updateProjectionMatrix();
    controls.target.copy(target);
    updateCamera("fixed", 0);
  }

  function setCameraMode(mode) {
    controls.enabled = mode === "orbit";
    canvas.classList.toggle("orbit", controls.enabled);
    controls.target.copy(target);
    controls.update();
  }

  window.addEventListener("resize", resize);
  resize();
  return { available: true, scene, camera, renderer, setCameraMode, updateCamera,
    render: () => renderer.render(scene, camera) };
}
