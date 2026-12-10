import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { buildRoom } from "./room.js";
import { buildTree, makeTreeLights } from "./tree.js";
import { createDecorationFactory, decorationPosition, ORNAMENTS, SIZES } from "./decorations.js";

const CAMERA_HOME = new THREE.Vector3(0.33, 1.52, 3.71);
const CAMERA_TARGET = new THREE.Vector3(0, 1.16, 0);
const GOOD = 0xffd094;
const INVALID = 0xff846c;

export function createScene(canvas, compact) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x514e43);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.035, 24);
  camera.position.copy(CAMERA_HOME);
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, alpha: false, powerPreference: compact ? "default" : "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.35 : 1.7));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.99;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const environment = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const reflection = pmrem.fromScene(environment, 0.024, 0.1, 40);
  scene.environment = reflection.texture;
  scene.environmentIntensity = 0.43;
  environment.dispose();
  pmrem.dispose();

  const warm = new THREE.DirectionalLight(0xffd6ac, 1.48);
  warm.position.set(2.35, 4.2, 1.90);
  warm.castShadow = true;
  const shadow = warm.shadow;
  shadow.mapSize.setScalar(compact ? 1024 : 2048);
  Object.assign(shadow.camera, { left: -2.22, right: 2.22, top: 2.36, bottom: -2.12, near: 0.7, far: 8.7 });
  shadow.camera.updateProjectionMatrix();
  shadow.normalBias = 0.018;
  shadow.bias = -0.00028;
  shadow.radius = 3;
  warm.target.position.y = 0.75;
  const windowLight = new THREE.DirectionalLight(0x9bbaff, 0.86);
  windowLight.position.set(-3.4, 2.8, -3.70);
  const frontFill = new THREE.DirectionalLight(0xffe4c6, 0.27);
  frontFill.position.set(-2.40, 1.35, 2.65);
  scene.add(warm, warm.target, windowLight, frontFill, new THREE.HemisphereLight(0xbecdeb, 0x9f7152, 0.63));

  const room = buildRoom(scene);
  const tree = buildTree({ compact });
  const lights = makeTreeLights(tree.anchors);
  scene.add(tree.group, lights.group);
  const makeDecoration = createDecorationFactory();
  const models = new Map();
  const decorationGroup = new THREE.Group();
  scene.add(decorationGroup);

  const markerMaterial = new THREE.MeshBasicMaterial({
    color: GOOD, transparent: true, opacity: 0.89, depthWrite: false, toneMapped: false, side: THREE.DoubleSide
  });
  const selectionMaterial = markerMaterial.clone();
  selectionMaterial.color.setHex(0xe6bd82);
  const ringGeometry = new THREE.RingGeometry(0.85, 1, 40);
  const marker = new THREE.Mesh(ringGeometry, markerMaterial);
  const selectionIndicator = new THREE.Mesh(ringGeometry, selectionMaterial);
  marker.visible = false;
  selectionIndicator.visible = false;
  scene.add(marker, selectionIndicator);

  let ghost = null;
  let ghostSignature = "";
  let frame = 0;
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(CAMERA_TARGET);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.16;
  controls.minDistance = 1.13;
  controls.maxDistance = 4.21;
  controls.minPolarAngle = 0.61;
  controls.maxPolarAngle = 1.65;
  controls.rotateSpeed = 0.70;
  controls.zoomSpeed = 0.79;
  controls.update();

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const viewport = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  const fireBounds = new THREE.Sphere(new THREE.Vector3(-2.06,.75,-3.8),.94);
  let inView = true;
  let emberTimer;
  function frameScene(now) {
    frame = 0;
    controls.update();
    if (marker.visible && marker.userData.billboard) marker.quaternion.copy(camera.quaternion);
    if (selectionIndicator.visible && selectionIndicator.userData.billboard) {
      selectionIndicator.quaternion.copy(camera.quaternion);
    }
    const hearthVisible = room.update(camera, still.matches ? 1 : now / 1000);
    renderer.render(scene, camera);
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    viewport.setFromProjectionMatrix(projection);
    clearTimeout(emberTimer);
    if (inView && !document.hidden && !still.matches && hearthVisible && viewport.intersectsSphere(fireBounds)) {
      emberTimer = setTimeout(draw, 100);
    }
  }

  function draw() {
    if (!frame) frame = requestAnimationFrame(frameScene);
  }
  controls.addEventListener("change", draw);
  still.addEventListener("change", draw);
  document.addEventListener("visibilitychange", draw);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    draw();
  }).observe(canvas);
  const resize = () => {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 0.69 ? 48 : 42;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    draw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const projected = new THREE.Vector3();
  const floorPosition = new THREE.Vector3();
  const ornamentCenter = new THREE.Vector3();
  const viewDirection = new THREE.Vector3();
  const towardTwig = new THREE.Vector3();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.007);

  function cast(x, y) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2);
    camera.updateMatrixWorld();
    raycaster.setFromCamera(pointer, camera);
    return rect;
  }

  function foliageInFront(point, ornament) {
    ornamentCenter.copy(point);
    ornamentCenter.y -= ornament.drop;
    viewDirection.subVectors(camera.position, ornamentCenter);
    const cameraDistance = viewDirection.length();
    viewDirection.divideScalar(cameraDistance);
    let obstruction = 0;
    for (const twig of tree.twigCenters) {
      towardTwig.subVectors(twig, ornamentCenter);
      const distance = towardTwig.dot(viewDirection);
      if (distance < 0.025 || distance > cameraDistance) continue;
      const clearance = towardTwig.lengthSq() - distance * distance;
      if (clearance < 0.0020) {
        obstruction += 1 - clearance / 0.0020;
        if (obstruction >= 2.7) return 2.7;
      }
    }
    return obstruction;
  }

  function findBranch(type, x, y, tap) {
    const rect = cast(x, y);
    let best = null;
    let bestScore = Infinity;
    for (const [anchor, point] of tree.anchors) {
      if ((type === "star") !== (anchor === "top")) continue;
      // Offer the branches on the side the user is looking at.
      const radius = Math.hypot(point.x, point.z);
      if (type !== "star" && radius > 0.11 &&
          point.x * (camera.position.x - point.x) + point.z * (camera.position.z - point.z) < -0.035) continue;
      projected.copy(point);
      if (type === "star") projected.y += 0.035;
      projected.project(camera);
      const offsetX = (projected.x - pointer.x) * rect.width / 2;
      const offsetY = (projected.y - pointer.y) * rect.height / 2;
      const radiusPx = type === "star" ? 55 : tap ? 32 : 27;
      const distance = Math.hypot(offsetX, offsetY);
      if (projected.z < -1 || projected.z > 1 || distance > radiusPx) continue;
      const depth = Math.sqrt(camera.position.distanceToSquared(point));
      const obstruction = type === "star" ? 0 : foliageInFront(point, ORNAMENTS[type]);
      const score = distance + depth * 17 + obstruction * 11;
      if (score < bestScore) {
        bestScore = score;
        best = anchor;
      }
    }
    return best;
  }

  function findFloor(x, y) {
    cast(x, y);
    if (!raycaster.ray.intersectPlane(floor, floorPosition)) return null;
    // A ray just below the horizon can hit many metres behind the room.
    if (Math.hypot(floorPosition.x, floorPosition.z) > 3) return null;
    return { x: floorPosition.x, z: floorPosition.z };
  }

  function pickDecoration(x, y) {
    cast(x, y);
    for (const crossing of raycaster.intersectObjects(decorationGroup.children, true)) {
      let root = crossing.object;
      while (root.parent !== decorationGroup) root = root.parent;
      const item = root.userData.item;
      if (item.type !== "gift" && item.type !== "star" &&
          root.position.x * (camera.position.x - root.position.x) +
          root.position.z * (camera.position.z - root.position.z) < -0.05) continue;
      return item.id;
    }
    return null;
  }

  function position(model, item) {
    model.position.copy(decorationPosition(item, tree.anchors));
    const angle = Math.atan2(model.position.x, model.position.z);
    model.rotation.y = item.type === "gift" ? 0 : item.type === "star" ? 0.13 : angle;
  }

  function sync(items) {
    const ids = new Set(items.map(item => item.id));
    for (const [id, model] of models) {
      if (ids.has(id)) continue;
      models.delete(id);
      decorationGroup.remove(model);
    }
    for (const item of items) {
      let model = models.get(item.id);
      if (!model) {
        model = makeDecoration(item);
        models.set(item.id, model);
        decorationGroup.add(model);
      }
      model.userData.item = item;
      position(model, item);
      model.updateMatrixWorld(true);
    }
    renderer.shadowMap.needsUpdate = true;
    draw();
  }

  function showRing(indicator, item, highlight = false) {
    indicator.position.copy(decorationPosition(item, tree.anchors));
    indicator.userData.billboard = item.type !== "gift";
    indicator.material.depthTest = item.type === "gift";
    indicator.renderOrder = item.type === "gift" ? 0 : 4;
    if (item.type === "gift") {
      const size = SIZES[item.size];
      indicator.rotation.set(-Math.PI / 2, 0, 0);
      indicator.scale.set(size.width * 0.79, size.depth * 0.80, 1);
      indicator.position.y += 0.006;
    } else {
      indicator.scale.setScalar(highlight ? 0.023 : 0.013);
      indicator.position.y += item.type === "star" ? 0.085 : highlight ? -ORNAMENTS[item.type].drop : 0.004;
    }
  }

  function preview(item, valid) {
    if (ghost) ghost.visible = false;
    marker.visible = Boolean(item);
    if (item) {
      marker.material.color.setHex(valid ? GOOD : INVALID);
      showRing(marker, item);
    }
    if (item && valid) {
      const signature = [item.type, item.size, item.variant].join("/");
      if (ghostSignature !== signature) {
        if (ghost) scene.remove(ghost);
        ghost = makeDecoration(item);
        ghost.traverse(child => { child.castShadow = false; });
        scene.add(ghost);
        ghostSignature = signature;
      }
      position(ghost, item);
      ghost.visible = true;
    }
    draw();
  }

  function select(item) {
    selectionIndicator.visible = Boolean(item);
    if (item) showRing(selectionIndicator, item, true);
    draw();
  }

  function turn(direction) {
    const offset = camera.position.clone().sub(controls.target);
    const angle = new THREE.Spherical().setFromVector3(offset);
    angle.theta += direction * Math.PI / 5;
    camera.position.copy(controls.target).add(offset.setFromSpherical(angle));
    controls.update();
    draw();
  }

  return {
    anchors: tree.anchors, findBranch, findFloor, pickDecoration, preview, select, sync, turn,
    setLights(enabled) {
      lights.setEnabled(enabled);
      draw();
    },
    resetView() {
      controls.target.copy(CAMERA_TARGET);
      camera.position.copy(CAMERA_HOME);
      controls.update();
      draw();
    }
  };
}
