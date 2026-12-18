(() => {
  "use strict";

  const board = document.querySelector("#board");
  const print = document.querySelector("#print");
  const picture = document.querySelector("#picture");
  const progress = document.querySelector("#progress");
  const message = document.querySelector("#message");
  const replay = document.querySelector("#replay");
  const viewer = document.querySelector("#viewer");
  const chooser = document.querySelector("#chooser");
  const settings = document.querySelector("#settings");
  const meter = document.querySelector("#meter");
  const brickScenes = [
    { file: "castle-assault", title: "Castle Assault", style: "Toy bricks", alt: "A knight on a white horse raises a shield as a green dragon swoops over the castle drawbridge." },
    { file: "city-chase", title: "City Chase", style: "Toy bricks", alt: "A police car races past a pizzeria after a thief carrying a giant blue diamond in a red convertible." },
    { file: "rooftop-rescue", title: "Rooftop Rescue", style: "Toy bricks", alt: "A hero with a jetpack carries an orange kitten over moonlit rooftops." }
  ];
  const winterScenes = [
    { file: "alpine-station", title: "Alpine Station", style: "Gouache", alt: "A snowbound railway station with glowing windows and a small red train at dusk." },
    { file: "winter-creek", title: "Winter Creek", style: "Gouache", alt: "A fox walks past snow-covered stones beside a creek in a winter woodland." },
    { file: "winter-window", title: "Winter Window", style: "Gouache", alt: "An enamel teapot, a mug and a wool scarf sit by a snowy cottage window." }
  ];
  const classicScenes = [
    { file: "owl-creek", title: "Owl Creek", style: "Gouache", alt: "Two tawny owls beside a mountain creek at sunset." },
    { file: "moonlit-falls", title: "Moonlit Falls", style: "Cut paper", alt: "A white barn owl flies over a waterfall beneath a golden moon." },
    { file: "wildflower-bend", title: "Wildflower Bend", style: "Watercolor", alt: "A fox crosses a log above a stream surrounded by alpine wildflowers." },
    { file: "morning-fetch", title: "Morning Fetch", style: "Wax crayon", alt: "A golden retriever carries a red ball across a daisy lawn, past two cats and a red lawn mower." },
    { file: "puddle-patrol", title: "Puddle Patrol", style: "Clay diorama", alt: "A dachshund peers into a puddle while two cats lounge beside the porch and a green mower stands by the shed." },
    { file: "orchard-at-dusk", title: "Orchard at Dusk", style: "Embroidery", alt: "A border collie watches two cats play with fallen apples beside a red reel mower in a twilight orchard." }
  ];
  const collections = [["#brick-options", brickScenes], ["#winter-options", winterScenes], ["#classic-options", classicScenes]];
  const scenes = collections.flatMap(([, items]) => items);
  // Each cut keeps the picture's 4:3 aspect ratio and uses 100-unit square pieces.
  const cuts = [4, 8, 12];
  const requestedScene = new URLSearchParams(location.search).get("scene");
  let scene = scenes.find(item => item.file === requestedScene) || scenes[0], columns = 8, rows = 6;
  const pieces = [];
  const edges = new Map();
  const groups = new Set();
  let size, drag;

  function svg(tag, attrs = {}) {
    const el = document.createElementNS(board.namespaceURI, tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    return el;
  }

  // Store each physical cut as cubic segments. Its neighbor traverses the same
  // segments backwards, including reversed control points.
  function side(x1, y1, x2, y2) {
    const reverse = x1 > x2 || y1 > y2;
    const [x, y, endX, endY] = reverse ? [x2, y2, x1, y1] : [x1, y1, x2, y2];
    const rim = x === endX ? x === 0 || x === columns * 100 : y === 0 || y === rows * 100;
    if (rim) return 'L' + x2 + ',' + y2;
    const key = [x, y, endX, endY].join('/');
    if (!edges.has(key)) {
      const dx = (endX - x) / 100, dy = (endY - y) / 100;
      // The cut above the adult owl arches into the sky to preserve its face.
      const aboveOwl = scene.file === "owl-creek" && columns === 4 && dx === 1 && x === 300 && y === 100;
      const sign = aboveOwl ? -1 : ((x + y) / 100 + dx) % 2 ? 1 : -1;
      const mid = 48 + ((x / 100 + 2 * y / 100) % 3) * 3;
      const point = ([u, v]) => {
        const arch = aboveOwl ? 10 * Math.sin(Math.PI * u / 100) : 0;
        return [x + dx * u - dy * v * sign, y + dy * u + dx * v * sign - arch].join(',');
      };
      const segments = [
        [[0, 0], [16, 0], [mid - 5, -4], [mid - 7, 2]],
        [[mid - 7, 2], [mid - 21, 22], [mid + 21, 22], [mid + 7, 2]],
        [[mid + 7, 2], [mid + 5, -4], [85, 0], [100, 0]]
      ].map(curve => curve.map(point));
      edges.set(key, segments);
    }
    const curves = edges.get(key);
    return (reverse ? curves.slice().reverse().map(curve => curve.slice().reverse()) : curves)
      .map(curve => 'C' + curve.slice(1).join(' ')).join(' ');
  }

  function buildPieces() {
    for (const g of groups) g.el.remove();
    groups.clear();
    pieces.length = 0;
    edges.clear();
    for (const el of [print, picture]) {
      el.setAttribute("width", columns * 100);
      el.setAttribute("height", rows * 100);
    }
    for (let id = 0; id < columns * rows; id++) {
      const col = id % columns, row = Math.floor(id / columns);
      const x = col * 100, y = row * 100;
      const path = 'M' + x + ',' + y + side(x, y, x + 100, y) +
        side(x + 100, y, x + 100, y + 100) + side(x + 100, y + 100, x, y + 100) +
        side(x, y + 100, x, y) + 'Z';
      const el = svg("g", { class: "piece", tabindex: "0", role: "button", "aria-label": "Piece " + (id + 1), "data-piece": id });
      el.append(svg("path", { d: path, class: "edge" }));
      const neighbors = [];
      if (col > 0) neighbors.push(id - 1);
      if (col + 1 < columns) neighbors.push(id + 1);
      if (row > 0) neighbors.push(id - columns);
      if (row + 1 < rows) neighbors.push(id + columns);
      pieces.push({ id, el, x, y, neighbors });
    }
  }

  function render(g) {
    g.el.setAttribute("transform", 'translate(' + g.x + ' ' + g.y + ')');
  }

  function bound(g) {
    const b = g.bounds;
    g.x = Math.max(3 - b.x, Math.min(size.w - b.x - b.width - 3, g.x));
    g.y = Math.max(3 - b.y, Math.min(size.h - b.y - b.height - 3, g.y));
    render(g);
  }

  function updateProgress() {
    const count = pieces.length - groups.size;
    progress.value = count + " / " + (pieces.length - 1);
    meter.max = pieces.length - 1;
    meter.value = count;
    const done = groups.size === 1;
    board.classList.toggle("complete", done);
    replay.hidden = !done;
    message.textContent = done ? scene.title + " complete!" : "";
  }

  function scatter() {
    for (const g of groups) g.el.remove();
    groups.clear();
    const slots = [];
    for (let row = 0; row < size.slotRows; row++) {
      for (let col = 0; col < size.slotCols; col++) {
        const u = (col + .5) / size.slotCols, v = (row + .5) / size.slotRows;
        slots.push({ x: u * size.w, y: v * size.h, distance: Math.max(Math.abs(u - .5), Math.abs(v - .5)) });
      }
    }
    // Leave the innermost slots free for building the first few groups.
    slots.sort((a, b) => b.distance - a.distance);
    slots.length = pieces.length;
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    for (const p of pieces) {
      const el = svg("g", { class: "cluster" });
      el.append(p.el);
      board.append(el);
      const slot = slots[p.id];
      const g = { el, members: [p], bounds: p.el.querySelector(".edge").getBBox(),
        x: slot.x - p.x - 50 + (Math.random() - .5) * 10,
        y: slot.y - p.y - 50 + (Math.random() - .5) * 10 };
      groups.add(g);
      p.group = g;
      p.el.setAttribute("tabindex", "0");
      bound(g);
    }
    updateProgress();
  }

  function center(g) {
    g.x = (size.w - columns * 100) / 2;
    g.y = (size.h - rows * 100) / 2;
    render(g);
  }

  function resize() {
    const rect = board.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const wanted = Math.ceil(pieces.length * 1.25);
    let pitch = 0, slotCols, slotRows;
    for (let cols = 1; cols <= wanted; cols++) {
      const bands = Math.ceil(wanted / cols);
      const step = Math.min(rect.width / cols, rect.height / bands);
      if (step > pitch) { pitch = step; slotCols = cols; slotRows = bands; }
    }
    const pictureScale = Math.min(rect.width / (columns * 100 + 14), rect.height / (rows * 100 + 14));
    const scale = groups.size === 1 ? pictureScale : Math.min(pitch / 132, pictureScale);
    const old = size;
    size = { w: rect.width / scale, h: rect.height / scale, slotCols, slotRows };
    board.setAttribute("viewBox", '0 0 ' + size.w + ' ' + size.h);
    if (!old) return scatter();
    cancelDrag();
    for (const g of groups) {
      if (groups.size === 1) return center(g);
      const cx = g.bounds.x + g.bounds.width / 2, cy = g.bounds.y + g.bounds.height / 2;
      g.x = (g.x + cx) * size.w / old.w - cx;
      g.y = (g.y + cy) * size.h / old.h - cy;
      bound(g);
    }
  }

  function nearest(g) {
    let best, distance = 24;
    for (const p of g.members) {
      for (const id of p.neighbors) {
        const other = pieces[id].group;
        if (other === g) continue;
        const d = Math.hypot(g.x - other.x, g.y - other.y);
        if (d < distance) { distance = d; best = other; }
      }
    }
    return best;
  }

  function connect(g) {
    let other = nearest(g);
    if (!other) return;
    g.x = other.x;
    g.y = other.y;
    while (other) {
      for (const p of other.members) {
        g.members.push(p);
        g.el.append(p.el);
        p.group = g;
      }
      other.el.remove();
      groups.delete(other);
      other = nearest(g);
    }
    const boxes = g.members.map(p => p.el.querySelector(".edge").getBBox());
    const x = Math.min(...boxes.map(b => b.x)), y = Math.min(...boxes.map(b => b.y));
    g.bounds = { x, y, width: Math.max(...boxes.map(b => b.x + b.width)) - x,
      height: Math.max(...boxes.map(b => b.y + b.height)) - y };
    bound(g);
    if (groups.size === 1) {
      resize();
      for (const p of pieces) p.el.setAttribute("tabindex", "-1");
    }
    updateProgress();
  }

  function local(e) {
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(board.getScreenCTM().inverse());
  }

  function cancelDrag() {
    if (!drag) return;
    const { g, pointerId } = drag;
    drag = null;
    g.el.classList.remove("held");
    if (board.hasPointerCapture(pointerId)) board.releasePointerCapture(pointerId);
  }

  board.addEventListener("pointerdown", e => {
    const target = e.target.closest(".piece");
    if (!target || e.button !== 0 || drag || groups.size === 1) return;
    e.preventDefault();
    const g = pieces[Number(target.dataset.piece)].group;
    const pos = local(e);
    board.append(g.el);
    g.el.classList.add("held");
    drag = { g, dx: pos.x - g.x, dy: pos.y - g.y, pointerId: e.pointerId };
    board.setPointerCapture(e.pointerId);
  });
  function move(e) {
    const pos = local(e);
    drag.g.x = pos.x - drag.dx;
    drag.g.y = pos.y - drag.dy;
    bound(drag.g);
  }
  board.addEventListener("pointermove", e => {
    if (drag?.pointerId === e.pointerId) move(e);
  });
  board.addEventListener("pointerup", e => {
    if (drag?.pointerId !== e.pointerId) return;
    const g = drag.g;
    move(e);
    cancelDrag();
    connect(g);
  });
  for (const type of ["pointercancel", "lostpointercapture"]) {
    board.addEventListener(type, e => { if (drag?.pointerId === e.pointerId) cancelDrag(); });
  }
  board.addEventListener("keydown", e => {
    const target = e.target.closest(".piece");
    if (!target || groups.size === 1 || drag) return;
    const g = pieces[Number(target.dataset.piece)].group;
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (delta) {
      e.preventDefault();
      const step = e.shiftKey ? 25 : 6;
      g.x += delta[0] * step;
      g.y += delta[1] * step;
      board.append(g.el);
      target.focus({ preventScroll: true });
      bound(g);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      connect(g);
      if (groups.size === 1) replay.focus();
    }
  });

  document.querySelector("#reference").addEventListener("click", () => viewer.showModal());
  viewer.addEventListener("click", e => { if (e.target === viewer) viewer.close(); });
  replay.addEventListener("click", () => { start(scene, columns); pieces[0].el.focus({ preventScroll: true }); });
  function start(nextScene, nextColumns) {
    cancelDrag();
    scene = nextScene;
    columns = nextColumns;
    rows = columns * 3 / 4;
    const url = scene.file + ".webp";
    picture.setAttribute("href", url);
    document.querySelector("#reference img").src = url;
    const full = document.querySelector("#full-picture");
    full.src = url;
    full.alt = scene.alt;
    document.querySelector("#caption").textContent = scene.title;
    document.querySelector("#title").textContent = scene.title;
    document.querySelector("#edition").textContent = scene.style + " · " + (columns * rows) + " pieces";
    buildPieces();
    size = null;
    resize();
  }

  function addOption(container, name, value, content) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = name;
    input.value = value;
    label.append(input, content);
    container.append(label);
  }

  for (const [selector, collection] of collections) {
    const container = document.querySelector(selector);
    for (const item of collection) {
      const content = document.createElement("span");
      content.className = "option";
      const img = document.createElement("img");
      img.src = item.file + ".webp";
      img.alt = "";
      img.loading = "lazy";
      const title = document.createElement("strong"), style = document.createElement("small");
      title.textContent = item.title;
      style.textContent = item.style;
      content.append(img, title, style);
      addOption(container, "scene", item.file, content);
    }
  }
  for (const cols of cuts) {
    const content = document.createElement("span");
    content.className = "option";
    content.textContent = cols * cols * 3 / 4;
    addOption(document.querySelector("#cut-options"), "columns", cols, content);
  }
  document.querySelector("#choose").addEventListener("click", () => {
    settings.elements.scene.value = scene.file;
    settings.elements.columns.value = String(columns);
    chooser.showModal();
  });
  document.querySelector("#dismiss").addEventListener("click", () => chooser.close());
  settings.addEventListener("submit", e => {
    e.preventDefault();
    const nextScene = scenes.find(item => item.file === settings.elements.scene.value);
    const nextColumns = Number(settings.elements.columns.value);
    chooser.close();
    if (nextScene !== scene || nextColumns !== columns) start(nextScene, nextColumns);
  });

  start(scene, columns);
  new ResizeObserver(resize).observe(board);
})();
