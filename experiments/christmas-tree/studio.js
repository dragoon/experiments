import { createScene } from "./scene.js";
import { decorationName, FINISHES, ORNAMENTS, placementError, SIZES, WRAPPINGS } from "./decorations.js";

const STORAGE_KEY = "christmas-tree-studio:v1";
const MAX_UNDO = 45;
const byId = id => document.getElementById(id);

function festiveLayout(anchors) {
  const items = [{ id: "starter-star", type: "star", variant: "champagne", anchor: "top" }];
  const styles = [
    ["painted", "cranberry"], ["fluted", "champagne"], ["bauble", "cranberry"],
    ["finial", "ice"], ["bell", "champagne"], ["painted", "pine"], ["bow", "cranberry"]
  ];
  // Wind around the outside of the fir, using real attachment points for every piece.
  const branches = [...anchors].filter(([id]) => id.endsWith("-tip"));
  for (let i = 0; i < 28; i++) {
    const height = 0.40 + i * 0.058;
    const angle = i * 2.4 + 1.25;
    const [type, variant] = styles[i % styles.length];
    const targetRadius = (2.22 - height) * 0.50;
    const targetX = Math.cos(angle) * targetRadius, targetZ = Math.sin(angle) * targetRadius;
    const score = ([, p]) => (p.x - targetX) ** 2 + 2 * (p.y - height) ** 2 + (p.z - targetZ) ** 2;
    const nearest = branches.sort((a, b) => score(a) - score(b)).find(([anchor]) =>
      !placementError({ type, variant, anchor }, items, anchors));
    if (nearest) items.push({ id: `starter-${i}`, type, variant, anchor: nearest[0] });
  }
  for (const [size, variant, x, z] of [["large", "pine", -0.59, 0.36],
    ["small", "kraft", -0.39, 0.63], ["medium", "cranberry", 0.49, 0.31]]) {
    items.push({ id: `starter-${size}`, type: "gift", size, variant, x, z });
  }
  return items;
}

function restore(anchors) {
  const layout = { items: [], lights: true };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return { ...layout, items: festiveLayout(anchors) };
    if (!Array.isArray(saved.items)) return layout;
    layout.lights = saved.lights !== false;
    const ids = new Set();
    for (const item of saved.items) {
      if (!item || typeof item.id !== "string" || ids.has(item.id)) continue;
      const valid = item.type === "gift"
        ? Object.hasOwn(SIZES, item.size) && WRAPPINGS.includes(item.variant) &&
          Number.isFinite(item.x) && Number.isFinite(item.z)
        : Object.hasOwn(ORNAMENTS, item.type) && ORNAMENTS[item.type].variants.includes(item.variant);
      if (valid && !placementError(item, layout.items, anchors)) {
        layout.items.push(item);
        ids.add(item.id);
      }
    }
  } catch {
    // An unavailable or unreadable save still allows decorating a new tree.
  }
  return layout;
}

export function start() {
  const canvas = byId("scene");
  const stage = byId("stage");
  const palette = byId("palette");
  const feedback = byId("placement-feedback");
  const placeButton = byId("place");
  const toolActions = byId("stage-actions");
  const undoButton = byId("undo");
  const lightsButton = byId("lights");
  const saveStatus = byId("save-status");
  const variants = byId("swatches");
  const ornamentButtons = Object.entries(ORNAMENTS).map(([type, ornament], index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "product";
    button.dataset.ornament = type;
    const art = document.createElement("span");
    art.className = "ornament-art";
    art.setAttribute("aria-hidden", "true");
    art.style.backgroundPosition = `${index % 4 * 100 / 3}% ${Math.floor(index / 4) * 100}%`;
    button.append(art, document.createTextNode(ornament.label));
    return button;
  });
  byId("ornaments").replaceChildren(...ornamentButtons);
  const sizeButtons = [...document.querySelectorAll("[data-size]")];
  const tabs = [...document.querySelectorAll("[data-tab]")];
  const touchLayout = matchMedia("(pointer: coarse)").matches;
  const scene = createScene(canvas, touchLayout || matchMedia("(max-width: 760px)").matches);
  const undo = [];
  let layout = restore(scene.anchors);
  let idSequence = Date.now();
  let defaultWrap = "cranberry";
  const finishChoices = Object.fromEntries(Object.entries(ORNAMENTS).map(([type, ornament]) => [type, ornament.variants[0]]));

  let tab = "ornaments";
  let tool = null;
  let selectedId = null;
  let candidate = null;
  let invalid = "";
  let usesTouch = touchLayout;

  function setPressed(button, pressed) {
    button.setAttribute("aria-pressed", String(pressed));
  }

  function selected() {
    return layout.items.find(item => item.id === selectedId) || null;
  }

  function updateInterface() {
    const item = selected();
    const changing = tool && tool.id;
    byId("ornaments").hidden = tab !== "ornaments";
    byId("gifts").hidden = tab !== "gifts";
    byId("intro").textContent = tab === "ornaments"
      ? "Choose an ornament and find a branch."
      : "Choose a box and find a spot near the tree.";
    for (const button of tabs) setPressed(button, button.dataset.tab === tab);
    for (const button of ornamentButtons) {
      setPressed(button, tool?.type === button.dataset.ornament && !changing);
    }
    for (const button of sizeButtons) setPressed(button, tool?.type === "gift" && tool.size === button.dataset.size && !changing);
    byId("selected").hidden = !item || Boolean(changing);
    if (item) byId("selected-name").textContent = decorationName(item);
    byId("layout-action").textContent = layout.items.length ? "Start with a bare tree" : "Add a festive mix";
    undoButton.disabled = undo.length === 0;
    setPressed(lightsButton, layout.lights);
    byId("count").textContent = `${layout.items.length} placed`;
    byId("camera-hint").textContent = usesTouch ? "Drag to turn · Pinch to zoom" : "Drag to turn · Scroll to zoom";
    stage.dataset.mode = tool ? "place" : "browse";
    toolActions.hidden = !tool;
    placeButton.hidden = !usesTouch;
    placeButton.disabled = !candidate || Boolean(invalid);
    byId("cancel").textContent = changing ? "Cancel move" : "Cancel";
    for (const button of sizeButtons) {
      button.style.setProperty("--wrap-color", FINISHES[defaultWrap].swatch);
    }
  }

  function updateFinishes() {
    const available = tool && !tool.id
      ? (tool.type === "gift" ? WRAPPINGS : ORNAMENTS[tool.type].variants)
      : [];
    byId("finishes").hidden = available.length < 2;
    byId("finish-heading").textContent = tool?.type === "gift" ? "Wrapping" : "Colour";
    if (available.length < 2) {
      variants.replaceChildren();
      return;
    }
    const before = [...variants.children].map(button => button.dataset.finish);
    if (available.join() !== before.join()) {
      variants.replaceChildren(...available.map(variant => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.finish = variant;
        button.title = FINISHES[variant].label;
        button.setAttribute("aria-label", FINISHES[variant].label);
        button.style.setProperty("--swatch", FINISHES[variant].swatch);
        return button;
      }));
    }
    for (const button of variants.children) setPressed(button, tool.variant === button.dataset.finish);
  }

  function help() {
    const action = usesTouch ? "Tap" : "Click";
    if (tool.type === "gift") return `${action} the floor near the tree.`;
    if (tool.type === "star") return `${action} the tip of the tree.`;
    return `${action} a branch to hang the ornament.`;
  }

  function announce(message = "", error = false) {
    feedback.hidden = !message;
    if (feedback.textContent !== message) feedback.textContent = message;
    feedback.dataset.invalid = String(error);
  }

  function propose(item, emptyMessage) {
    candidate = item;
    invalid = candidate ? placementError(candidate, layout.items, scene.anchors) : "";
    scene.preview(candidate, Boolean(candidate && !invalid));
    placeButton.disabled = !candidate || Boolean(invalid);
    if (invalid) {
      announce(invalid, true);
    } else if (candidate) {
      announce(usesTouch ? "Preview ready. Tap Place to confirm." : "Click to place here.");
    } else {
      announce(emptyMessage || help());
    }
  }

  function select(id) {
    selectedId = id;
    scene.select(selected());
    updateInterface();
  }

  function cancel(message = "", keepSelection = false) {
    tool = null;
    candidate = null;
    invalid = "";
    if (!keepSelection) selectedId = null;
    scene.preview(null, false);
    scene.select(selected());
    updateInterface();
    updateFinishes();
    announce(message);
  }

  function useTool(next) {
    tool = next;
    candidate = null;
    invalid = "";
    if (!next.id) selectedId = null;
    scene.select(null);
    scene.preview(null, false);
    updateInterface();
    updateFinishes();
    announce(help());
  }

  function fromPoint(event) {
    if (tool.type === "gift") {
      const floor = scene.findFloor(event.clientX, event.clientY);
      return floor ? { ...tool, ...floor } : null;
    }
    const anchor = scene.findBranch(tool.type, event.clientX, event.clientY, usesTouch);
    return anchor ? { ...tool, anchor } : null;
  }

  function saveAndRender() {
    scene.sync(layout.items);
    scene.setLights(layout.lights);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
      saveStatus.textContent = "Saved on this device";
    } catch {
      saveStatus.textContent = "Local saving is unavailable";
    }
    updateInterface();
  }

  function commit(next) {
    undo.push(layout);
    if (undo.length > MAX_UNDO) undo.shift();
    layout = next;
    saveAndRender();
  }

  function place() {
    if (!candidate || invalid) return;
    const item = candidate.id ? candidate : { ...candidate, id: `decoration-${++idSequence}` };
    // Recheck against the committed layout before moving or adding anything.
    const problem = placementError(item, layout.items, scene.anchors);
    if (problem) {
      propose(item);
      return;
    }
    const moving = Boolean(candidate.id);
    const items = moving ? layout.items.map(previous => previous.id === item.id ? item : previous) : [...layout.items, item];
    commit({ ...layout, items });
    cancel(`${decorationName(item)} ${moving ? "moved" : "placed"}.`);
  }

  byId("layout-action").addEventListener("click", () => {
    const items = layout.items.length ? [] : festiveLayout(scene.anchors);
    commit({ ...layout, items });
    cancel(items.length ? "Festive mix added." : "Tree cleared. Use Undo to bring back your decorations.");
  });

  function undoLastEdit() {
    if (!undo.length) return;
    layout = undo.pop();
    saveAndRender();
    cancel("Last edit undone.");
  }

  for (const button of tabs) {
    button.addEventListener("click", () => {
      if (tab === button.dataset.tab) return;
      tab = button.dataset.tab;
      cancel();
    });
  }
  for (const button of ornamentButtons) {
    button.addEventListener("click", () => {
      const type = button.dataset.ornament;
      useTool({ type, variant: finishChoices[type] });
    });
  }
  for (const button of sizeButtons) {
    button.addEventListener("click", () => useTool({ type: "gift", size: button.dataset.size, variant: defaultWrap }));
  }
  variants.addEventListener("click", event => {
    const button = event.target.closest("[data-finish]");
    if (!tool || !button) return;
    const variant = button.dataset.finish;
    if (tool.type === "gift") defaultWrap = variant;
    else finishChoices[tool.type] = variant;
    tool = { ...tool, variant };
    if (candidate) propose({ ...candidate, variant });
    updateFinishes();
    updateInterface();
  });
  lightsButton.addEventListener("click", () => commit({ ...layout, lights: !layout.lights }));
  undoButton.addEventListener("click", undoLastEdit);
  byId("move").addEventListener("click", () => {
    const item = selected();
    if (item) useTool({ ...item });
  });
  byId("remove").addEventListener("click", () => {
    const item = selected();
    if (!item) return;
    commit({ ...layout, items: layout.items.filter(other => other.id !== item.id) });
    cancel(`${decorationName(item)} removed.`);
  });
  byId("cancel").addEventListener("click", () => cancel("", true));
  placeButton.addEventListener("click", place);
  byId("reset-view").addEventListener("click", () => {
    scene.resetView();
    if (tool && !usesTouch) propose(null);
  });
  document.querySelectorAll("[data-turn]").forEach(button => button.addEventListener("click", () => {
    scene.turn(Number(button.dataset.turn));
    if (tool && !usesTouch) propose(null);
  }));

  const pointers = new Set();
  let gesture = null;
  canvas.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    pointers.add(event.pointerId);
    if (pointers.size === 1) {
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
      const isTouch = event.pointerType !== "mouse";
      if (isTouch !== usesTouch) {
        usesTouch = isTouch;
        updateInterface();
      }
    } else if (gesture) {
      gesture.moved = true;
    }
  });
  canvas.addEventListener("pointermove", event => {
    if (gesture && gesture.id === event.pointerId &&
        Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 5 && !gesture.moved) {
      gesture.moved = true;
      if (tool && !usesTouch) propose(null);
    }
    if (pointers.size || !tool || event.pointerType !== "mouse") return;
    if (usesTouch) {
      usesTouch = false;
      updateInterface();
    }
    propose(fromPoint(event));
  });
  canvas.addEventListener("pointerup", event => {
    if (!pointers.delete(event.pointerId)) return;
    const click = gesture && gesture.id === event.pointerId && !gesture.moved &&
      Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) <= 5;
    if (!pointers.size) gesture = null;
    if (!click) return;
    if (!tool) {
      const id = scene.pickDecoration(event.clientX, event.clientY);
      select(id);
      announce(id ? `${decorationName(selected())} selected.` : "");
      return;
    }
    propose(fromPoint(event));
    if (!usesTouch) place();
  });
  function releasePointer(event) {
    if (!pointers.delete(event.pointerId)) return;
    if (gesture) gesture.moved = true;
    if (!pointers.size) gesture = null;
  }
  canvas.addEventListener("pointercancel", releasePointer);
  canvas.addEventListener("lostpointercapture", releasePointer);
  canvas.addEventListener("pointerleave", () => {
    if (tool && !usesTouch && pointers.size === 0) propose(null);
  });
  canvas.addEventListener("wheel", () => {
    if (tool && !usesTouch) propose(null);
  }, { passive: true });
  canvas.addEventListener("webglcontextlost", () => {
    palette.inert = true;
    lightsButton.disabled = true;
    byId("stage-ui").hidden = true;
    byId("fallback-title").textContent = "The 3D view stopped";
    byId("fallback-detail").textContent = "Reload to reopen your saved tree.";
    byId("fallback").hidden = false;
  });
  document.addEventListener("keydown", event => {
    if (palette.inert) return;
    if (event.key === "Escape" && (tool || selectedId)) cancel("", true);
    const undoShortcut = (event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === "z";
    if (undoShortcut && undo.length) {
      event.preventDefault();
      undoLastEdit();
    }
    if ((event.key === "Delete" || event.key === "Backspace") && selectedId && !tool) {
      event.preventDefault();
      byId("remove").click();
    }
  });

  saveAndRender();
  updateFinishes();
  palette.inert = false;
  lightsButton.disabled = false;
  byId("stage-ui").hidden = false;
}
