"use strict";
const $ = (selector) => document.querySelector(selector);
const icons = {
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.8 2.4c-1.5 1-1.8 1.4-1.8 2.6m0 3h.01"/>',
  heart:
    '<path d="M20.8 5.7a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 1 0-7.8 7.8L12 21l8.8-7.5a5.5 5.5 0 0 0 0-7.8Z"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  filters:
    '<path d="M3 7h8m4 0h6M3 17h3m4 0h11"/><circle cx="13" cy="7" r="2.3"/><circle cx="8" cy="17" r="2.3"/>',
  sort: '<path d="M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4"/>',
  grid:
    '<g fill="currentColor" stroke="none">' +
    [3, 13]
      .flatMap((x) => [3, 13].map((y) => `<rect x="${x}" y="${y}" width="8" height="8" rx="1.6"/>`))
      .join("") +
    "</g>",
  list: '<path d="M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  upload: '<path d="M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
  external: '<path d="M14 4h6v6M20 4 10 14M10 5H4v15h15v-6"/>',
};
function icon(name) {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true">${icons[name]}</svg>`;
}
document.querySelectorAll("[data-icon]").forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const format = (n) => n.toLocaleString("en-US");
const cdn = "https://cdn.rebrickable.com/media/";
const shortcuts = [
  ["3001", 4, "Brick 2 × 4"],
  ["3003", 1, "Brick 2 × 2"],
  ["3020", 10, "Plate 2 × 4"],
  ["3039", 14, "Slope 2 × 2"],
  ["3641", 0, "Tire 15 × 6"],
  ["3062b", 25, "Round 1 × 1"],
];
// The starting shelf showcases a mix of builds. Every one is filtered normally.
const featured = new Map(
  [
    "10220",
    "21338",
    "10497",
    "10315",
    "31109",
    "10298",
    "10305",
    "10281",
    "21327",
    "21325",
    "10317",
    "21335",
    "10331",
    "10297",
    "10290",
    "21318",
    "10330",
    "21319",
    "10283",
    "21322",
    "21310",
    "10265",
    "10312",
    "21344",
    "21330",
    "21323",
    "10318",
    "10311",
    "10278",
    "10242",
    "31120",
    "31136",
  ].map((n, i) => [n + "-1", i]),
);
let db, matches, results, shown;
let selection = [],
  filters = {},
  quickParts = [],
  suggestions = [],
  active = -1;
let collection;
let owned, scores;
const sourceWarnings = {};
let manualSort = "featured";
const search = $("#search"),
  modal = $("#modal"),
  body = $("#body");
const colorName = (id) => (id === null ? "Any color" : db.data.colors[id][0]);
const number = (set) => "#" + set.id.replace(/-1$/, "");
const pieceCount = (set) =>
  set.pieces ? format(set.pieces) + (set.pieces === 1 ? " piece" : " pieces") : "Piece count unknown";
const nameOf = (part) =>
  shortcuts.find((s) => s[0] === part.id)?.[2] || part.name.replaceAll(" x ", " × ");
const popular = () => shortcuts.map(([id]) => ({ part: db.byId.get(id), color: null }));

function picture(url, fallback = "") {
  if (!url) return '<span class="missing">No photo</span>';
  return `<img alt="" loading="lazy" referrerpolicy="no-referrer" src="${esc(url)}" data-fallback="${esc(fallback)}">`;
}
document.addEventListener(
  "error",
  (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.hasAttribute("data-fallback")) return;
    if (img.dataset.fallback) {
      img.src = img.dataset.fallback;
      img.dataset.fallback = "";
    } else img.outerHTML = '<span class="missing">No photo</span>';
  },
  true,
);

function thumb(part, color) {
  const preferred = color ?? shortcuts.find((row) => row[0] === part.id)?.[1];
  const { image } = part.colors.find((v) => v.color === preferred) || part.colors[0];
  const path = image.startsWith("ldraw/")
    ? image
    : (image.includes("/") ? image : "elements/" + image) + ".jpg";
  return `<span class="thumb">${picture(image ? cdn + "parts/" + path : "")}</span>`;
}
function photo(set, full = false) {
  const url = cdn + "sets/" + set.image;
  return set.image
    ? picture(full ? url : cdn + "thumbs/sets/" + set.image + "/400x400p.jpg", full ? "" : url)
    : picture("");
}
function optionRow({ part, color, qty }, i, suggestion = false) {
  const name = (qty ? qty + " × " : "") + esc(nameOf(part));
  const fixed = qty !== undefined;
  const content = `
    ${thumb(part, color)}<span class="label"><strong>${name}</strong>
    <small>#${esc(part.id)}${fixed ? " · " + esc(colorName(color)) : ""}</small></span>${icon("plus")}`;
  if (fixed) return `<button class="part" data-add="${i}" title="${esc(part.name)}">${content}</button>`;
  return `<div class="part selectable" data-row="${i}" ${suggestion ? `role="row" id="opt-${i}"` : ""}>
    <div class="part-action" ${suggestion ? 'role="gridcell"' : ""}>
      <button data-add="${i}" title="Add ${esc(part.name)}">${content}</button>
    </div>
    <div class="part-color" ${suggestion ? 'role="gridcell"' : ""}>${colorPicker(part, color)}</div>
  </div>`;
}
const colorFill = (color) =>
  color === null
    ? "conic-gradient(#ef4444,#ffda40,#31cf81,#3694fe,#ef4444)"
    : "#" + db.data.colors[color][1];
function swatch(color) {
  return `<span class="swatch" style="--color:${colorFill(color)}"></span>`;
}
function colorPicker(part, color) {
  const option = (id) =>
    `<option value="${id ?? ""}" style="--color:${colorFill(id)}" ${id === color ? "selected" : ""}>${esc(colorName(id))}</option>`;
  const groups = colorGroups(part.colors, db.data.colors);
  const options = groups.map(({ label, ids }) => {
    const list = ids.map(option).join("");
    return groups.length === 1 ? list : `<optgroup label="${label}">${list}</optgroup>`;
  });
  return `<label class="picker">${swatch(color)}<select aria-label="Color of ${esc(nameOf(part))} #${esc(part.id)}">
    ${option(null)}${options.join("")}
  </select>${icon("down")}</label>`;
}
function previewColor(select, rows) {
  const row = select.closest("[data-row]");
  const item = rows[row.dataset.row];
  item.color = select.value === "" ? null : Number(select.value);
  row.querySelector(".thumb").outerHTML = thumb(item.part, item.color);
  row.querySelector(".swatch").outerHTML = swatch(item.color);
  if (rows === suggestions) highlight(Number(row.dataset.row));
}
function renderTray() {
  const empty = !selection.length;
  quickParts = empty ? popular() : [];
  $("#trayTitle").innerHTML = empty
    ? "Popular parts"
    : `Your parts <b>${selection.reduce((n, x) => n + x.qty, 0)}</b>`;
  $("#clear").hidden = empty;
  $("#jump").hidden = selection.length < 2;
  $("#parts").className = empty ? "quick" : "chosen";
  $("#parts").innerHTML = empty
    ? quickParts.map((x, i) => optionRow(x, i)).join("")
    : selection
        .map(
          ({ part, color, qty }, i) => `
    <div class="item" data-index="${i}">
      ${thumb(part, color)}
      <div class="label"><strong title="${esc(part.name)}">${esc(nameOf(part))}</strong><small>#${esc(part.id)}</small></div>
      <button class="remove" aria-label="Remove ${esc(nameOf(part))}" data-action="remove">${icon("x")}</button>
      ${colorPicker(part, color)}
      <div class="quantity">
        <button data-action="minus" aria-label="Decrease quantity" ${qty === 1 ? "disabled" : ""}>${icon("minus")}</button>
        <input type="number" inputmode="numeric" aria-label="Quantity of ${esc(nameOf(part))}" min="1" max="9999" value="${qty}">
        <button data-action="plus" aria-label="Increase quantity">${icon("plus")}</button>
      </div>
    </div>`,
        )
        .join("") + `<button class="addNext">${icon("plus")} Add another part</button>`;
}
function update() {
  if (scores) {
    matches = scores.best(Number($("#minimum").value) || 1, Number($("#abovePercent").value));
  } else {
    matches = db.match(selection);
    renderTray();
  }
  renderResults();
}
function add(row, keepFocus = false) {
  if (scores) setMode(false);
  for (const { part, color } of row.batch || [row]) {
    const found = selection.find((item) => item.part === part && item.color === color);
    if (found) found.qty = Math.min(9999, found.qty + 1);
    else selection.push({ part, color, qty: 1 });
  }
  if (modal.open) modal.close();
  search.value = "";
  hideSuggestions();
  if (!keepFocus) search.blur();
  update();
}
$("#clear").onclick = () => {
  selection = [];
  update();
};
$("#parts").onclick = (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  if (button.classList.contains("addNext")) return search.focus();
  if (button.hasAttribute("data-add")) return add(quickParts[button.dataset.add]);
  const i = +button.closest(".item").dataset.index;
  const action = button.dataset.action;
  if (action === "remove") selection.splice(i, 1);
  else selection[i].qty = Math.min(9999, Math.max(1, selection[i].qty + (action === "plus" ? 1 : -1)));
  update();
  if (action !== "remove")
    $(`[data-index="${i}"] [data-action="${action}"]`)?.focus({ preventScroll: true });
};
$("#parts").onchange = (e) => {
  if (e.target.closest("[data-row]")) return previewColor(e.target, quickParts);
  const item = selection[e.target.closest(".item").dataset.index];
  if (e.target.tagName === "SELECT") item.color = e.target.value === "" ? null : +e.target.value;
  else item.qty = Math.min(9999, Math.max(1, Math.floor(Number(e.target.value) || 1)));
  update();
};

function hideSuggestions() {
  $("#suggestions").hidden = true;
  search.setAttribute("aria-expanded", "false");
  search.removeAttribute("aria-activedescendant");
  $("#erase").hidden = !search.value;
  active = -1;
}
function showSuggestions() {
  const q = search.value.trim();
  const batch = db.batch(q);
  suggestions = batch ? [{ batch }] : q ? db.search(q, "", 8) : popular();
  $("#options").innerHTML = batch
    ? `<div role="row" id="opt-0"><div role="gridcell"><button class="part" data-add="0">
    ${icon("plus")}<span class="label"><strong>Add ${batch.length} parts</strong><small>${esc(q)}</small></span></button></div></div>`
    : suggestions.map((x, i) => optionRow(x, i, true)).join("") ||
      "<p>No part found. Try a number or a shorter name.</p>";
  $("#options").scrollTop = 0;
  $("#suggestions").hidden = false;
  $("#erase").hidden = !search.value;
  search.setAttribute("aria-expanded", "true");
  highlight(q && suggestions.length ? 0 : -1);
  $("#moreParts").hidden = !!batch;
  $("#moreParts").innerHTML = (q ? "See all part results " : "Browse all parts ") + icon("arrow");
}
function highlight(i) {
  active = i;
  $("#options")
    .querySelectorAll('[role="row"]')
    .forEach((el, n) => el.setAttribute("aria-selected", n === i));
  if (i >= 0) {
    search.setAttribute("aria-activedescendant", "opt-" + i);
    $("#opt-" + i).scrollIntoView({ block: "nearest" });
  } else search.removeAttribute("aria-activedescendant");
}
search.onfocus = search.onclick = () => {
  if ($("#suggestions").hidden) showSuggestions();
};
search.oninput = showSuggestions;
$("#erase").onclick = () => {
  search.value = "";
  search.focus();
  showSuggestions();
};
$("#options").onchange = (e) => previewColor(e.target, suggestions);
$("#options").onclick = (e) => {
  const row = e.target.closest("button");
  if (row) add(suggestions[row.dataset.add]);
};
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#finder")) hideSuggestions();
});
document.addEventListener("focusin", (e) => {
  if (!e.target.closest("#finder")) hideSuggestions();
});
document.addEventListener("keydown", (e) => {
  if (modal.open) return;
  if (!scores && e.key === "/" && !e.metaKey && !e.ctrlKey && !e.target.matches("input,select")) {
    e.preventDefault();
    search.focus();
    search.select();
  }
  if (e.key === "Escape") {
    hideSuggestions();
    search.blur();
  }
  if (e.target !== search) return;
  if (e.key === "Enter" && suggestions.length && !$("#suggestions").hidden)
    add(suggestions[Math.max(0, active)], true);
  if (["ArrowUp", "ArrowDown"].includes(e.key) && suggestions.length) {
    e.preventDefault();
    if ($("#suggestions").hidden) showSuggestions();
    highlight(
      active < 0
        ? 0
        : (active + (e.key === "ArrowDown" ? 1 : -1) + suggestions.length) % suggestions.length,
    );
  }
});

function openDialog(title, html, type) {
  hideSuggestions();
  $("#saveNotice").hidden = true;
  $("#modalTitle").textContent = title;
  modal.className = type;
  body.innerHTML = html;
  if (!modal.open) modal.showModal();
  body.scrollTop = 0;
}
$("#close").onclick = () => modal.close();
modal.addEventListener("click", (e) => {
  if (e.target === modal) {
    const { left, right, top, bottom } = modal.getBoundingClientRect();
    if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) modal.close();
  }
});
$("#help").onclick = () =>
  openDialog(
    "How it works",
    `
  <h3>1. Find a part</h3><p>Look for a tiny number molded into the underside. Try <strong>3001</strong>, search for <strong>red brick 2x4</strong>, or browse by shape. A LEGO element number such as <strong>300121</strong> also selects the color. Paste several part numbers separated by commas or spaces to add them together.</p>
  <h3>2. Add what you have</h3><p>Each set must contain every part you add. Photos show example colors. Choose a color or increase the quantity to narrow the list. To require two different colors, select one color and add the part again.</p>
  <h3>3. Check the matches</h3><p>Open a set to see the matching pieces or view its inventory. Tap the heart to keep a set in <strong>My sets</strong>. Your list stays in this browser. Download a backup before clearing browser data or switching devices.</p>
  <h3>Match my collection</h3><p>Import loose parts, owned sets or both. BrickMatch adds each set’s pieces to your loose parts. Choose <strong>Hide owned sets</strong> to find new builds while using the pieces you own.</p>
  <p>Only part numbers in your collection count. If you have two red bricks and a set needs three red and one blue of that number, you have 2 of 4. Use Filters for total set size. Enter 80 in <strong>Match above (%)</strong> to see only scores higher than 80%.</p>
  <p class="note">Part search excludes printed pieces. Matches include spare parts and minifigure components in the Rebrickable catalog. Only sets with indexed inventories are shown.</p>`,
    "help",
  );
function browse(query = "") {
  const categories = Object.entries(db.data.categories).sort((a, b) => a[1].localeCompare(b[1]));
  openDialog(
    "Browse parts",
    `
    <div class="fields"><input id="query" placeholder="Part number or name" aria-label="Search all parts" value="${esc(query)}">
    <select id="category" aria-label="Part category"><option value="">All categories</option>
    ${categories.map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join("")}</select></div>
    <div id="choices"></div><button id="next" class="control">More parts</button>`,
    "browser",
  );
  partList(() => db.search($("#query").value, $("#category").value, Infinity));
}
function partList(getRows) {
  let rows, count;
  function next() {
    const batch = rows.slice(count, count + 36);
    $("#choices").insertAdjacentHTML("beforeend", batch.map((x, i) => optionRow(x, count + i)).join(""));
    count += batch.length;
    $("#next").hidden = count >= rows.length;
  }
  function refresh() {
    rows = getRows();
    count = 0;
    $("#choices").innerHTML = rows.length ? "" : "<p>No parts found. Try another name or category.</p>";
    next();
    body.scrollTop = 0;
  }
  $("#choices").onclick = (e) => {
    const row = e.target.closest("button");
    if (row) add(rows[row.dataset.add]);
  };
  $("#choices").onchange = (e) => previewColor(e.target, rows);
  $("#next").onclick = next;
  $("#query").oninput = refresh;
  if ($("#category")) $("#category").onchange = refresh;
  refresh();
}
$("#browse").onclick = () => browse();
$("#moreParts").onclick = () => browse(search.value);

function saveButton(set, expanded = false) {
  const on = collection.ids.has(set.id);
  const action = on ? "Remove from My sets" : "Save to My sets";
  return `<button class="save ${expanded ? "control" : "circle"}" aria-label="${action} · ${esc(set.name)}" title="${action}" aria-pressed="${on}" data-save="${set.index}">${icon("heart")}${expanded ? (on ? "Saved in My sets" : action) : ""}</button>`;
}
function card(set) {
  return `<article>
    <button class="card" data-set="${set.index}">
      <span class="photo">${photo(set)}</span>
      <span class="info">
        <span class="meta"><span>${esc(number(set))}</span><span>${esc(set.theme.replace("LEGO Ideas and CUUSOO", "Ideas"))}</span></span>
        <strong>${esc(set.name)}</strong>
        <small>${set.year} <span>·</span> ${pieceCount(set)}</small>
        ${scores && matches.has(set.index) ? scoreLabel(matches.get(set.index)) : ""}
      </span>
    </button>${saveButton(set)}
  </article>`;
}
function updateCollection() {
  $("#savedCount").textContent = format(collection.ids.size);
  $("#savedCount").hidden = !collection.ids.size;
  document.querySelectorAll("[data-save]").forEach((button) => {
    const set = db.sets[button.dataset.save];
    if (button.getAttribute("aria-pressed") !== String(collection.ids.has(set.id))) {
      const focused = document.activeElement === button;
      button.outerHTML = saveButton(set, button.classList.contains("control"));
      if (focused)
        (modal.open ? body : document)
          .querySelector(`[data-save="${set.index}"]`)
          ?.focus({ preventScroll: true });
    }
  });
  if (modal.open && modal.className === "saved") renderCollection();
}

const storageWarning =
  "Browser storage is unavailable. Download a backup from My sets before closing this tab.";
function renderCollection() {
  const query = $("#savedQuery").value.toLowerCase().trim().replace(/^#/, "");
  const all = collection.rows;
  const rows = all.filter((set) =>
    [set.id, set.name, set.theme].some((value) => value.toLowerCase().includes(query)),
  );
  const missing = collection.ids.size - all.length;
  $("#savedTotal").textContent = format(all.length);
  $("#backup").disabled = !collection.ids.size;
  $("#savedSearch").hidden = !all.length;
  $("#saveInfo").classList.toggle("warning", !collection.persistent);
  $("#saveInfo").textContent =
    (collection.persistent
      ? "Import a Rebrickable CSV to match your collection. JSON backups save and restore your favorites."
      : storageWarning) +
    (missing
      ? " Some saved sets are missing from this catalog. Their numbers are included in backups."
      : "");
  $(".savedRows").innerHTML = rows.length
    ? rows.map(card).join("")
    : all.length
      ? '<p class="empty">No saved sets match your search.</p>'
      : `<div class="empty">${icon("heart")}<h3>No sets saved yet</h3><p>Tap the heart on a set to find it here later.</p></div>`;
}

function downloadCollection() {
  const url = URL.createObjectURL(new Blob([collection.backup()], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "brickmatch-sets-" + new Date().toISOString().slice(0, 10) + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function readImport(files) {
  if (files.reduce((n, f) => n + f.size, 0) > 10 * 1024 * 1024)
    throw Error("Choose up to 10 MB of files.");
  const texts = await Promise.all(files.map((file) => file.text()));
  return parseCollectionImport(texts, db, owned);
}

function showSaved(query = "", scroll = 0) {
  openDialog(
    "My sets",
    `<div class="backupActions">
       <button class="primary" id="restore">${icon("upload")}Import CSV or JSON</button>
       <button class="control" id="backup">${icon("download")}Download backup</button>
       <input id="backupFile" type="file" accept=".csv,text/csv,.json,application/json" multiple hidden>
     </div>
     <p class="note" id="saveInfo"></p>
     <p id="restoreResult" role="status"></p>
     <label id="savedSearch">${icon("search")}<input id="savedQuery" type="search" placeholder="Search by name, theme or set number" aria-label="Search my sets"></label>
     <div class="savedRows"></div>`,
    "saved",
  );
  $("#modalTitle").insertAdjacentHTML("beforeend", '<b id="savedTotal"></b>');
  $("#savedQuery").value = query;
  $("#savedQuery").oninput = renderCollection;
  $("#backup").onclick = downloadCollection;
  $("#restore").onclick = () => $("#backupFile").click();
  $("#backupFile").onchange = async (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    e.target.value = "";
    const result = $("#restoreResult");
    const button = $("#restore");
    button.disabled = true;
    let incoming;
    try {
      incoming = await readImport(files);
    } catch (err) {
      result.textContent = err.message;
      return;
    } finally {
      button.disabled = false;
    }
    if (!result.isConnected || !modal.open) return;
    if (incoming.source !== "backup") {
      const search = $("#savedQuery").value;
      const top = body.scrollTop;
      return manageParts(incoming, () => showSaved(search, top));
    }
    try {
      const { added, unavailable } = collection.restore(incoming.text);
      $("#savedQuery").value = "";
      updateCollection();
      result.textContent =
        (added ? `Added ${added} ${added === 1 ? "set" : "sets"}.` : "No new sets to add.") +
        (unavailable ? ` Skipped ${unavailable} unavailable in this catalog.` : "");
    } catch {
      result.textContent = "This JSON file isn’t a BrickMatch backup. Choose a saved sets backup or a Rebrickable CSV.";
    }
  };
  renderCollection();
  body.scrollTop = scroll;
}
$("#saved").onclick = () => showSaved();

function stockSummary({ total, stock }) {
  return (
    format(total) +
    (total === 1 ? " piece" : " pieces") +
    " · " +
    format(stock.size) +
    (stock.size === 1 ? " part number" : " part numbers")
  );
}

function setMode(personal) {
  hideSuggestions();
  if (personal && !scores && $("#sort").value !== "best") manualSort = $("#sort").value;
  scores = personal ? db.compare(owned.stock) : null;
  $("#manual").hidden = $(".tray").hidden = personal;
  $("#personal").hidden = $("#threshold").hidden = !personal;
  $("#sort option[value=best]").hidden = !personal;
  $("#sort").value = personal ? "best" : manualSort;
  $("#matchCSV").innerHTML = owned
    ? icon("arrow") +
      "Match my collection · " +
      format(owned.total) +
      (owned.total === 1 ? " piece" : " pieces")
    : icon("upload") + "Match my collection <span>CSV</span>";
  $("#totals").textContent = owned ? stockSummary(owned) : "";
  const importWarning = Object.values(sourceWarnings).join(" ");
  $("#partsWarning").textContent = importWarning;
  $("#partsWarning").hidden = !importWarning;
  $("#ownedToggle").hidden = !owned?.sets;
  if (!owned?.sets) $("#hideOwned").checked = false;
  update();
}
$("#manualMode").onclick = () => setMode(false);
$("#matchCSV").onclick = () => (owned ? setMode(true) : manageParts());
$("#manage").onclick = () => manageParts();
$("#hidePacks").onchange = $("#hideOwned").onchange = renderResults;
const thresholds = document.querySelectorAll('#threshold input[type="number"]');
function resetThresholds() {
  for (const input of thresholds) input.value = input.defaultValue;
}
for (const input of thresholds) {
  input.oninput = () => {
    if (input.validity.valid) update();
  };
  input.onchange = () => {
    if (input.value && input.validity.valid) return;
    input.value = input.validity.rangeOverflow ? input.max : input.defaultValue;
    update();
  };
}

function showStock(stock) {
  const rows = [];
  for (const [part, counts] of stock) {
    for (const [color, qty] of counts) rows.push({ part, color, qty });
  }
  function showRows() {
    const words = normalize($("#checkParts").value).split(" ");
    const found = words[0]
      ? rows.filter(({ part, color }) => {
          const text = part.key + " " + part.text + " " + normalize(colorName(color));
          return words.every((word) => text.includes(word));
        })
      : rows;
    let shown = 0;
    $("#stockRows").innerHTML = found.length ? "" : "<p>No matching parts.</p>";
    function next() {
      $("#stockMore")?.remove();
      const batch = found.slice(shown, shown + 50);
      $("#stockRows").insertAdjacentHTML(
        "beforeend",
        batch
          .map(
            ({ part, color, qty }) =>
              `<div><span>#${esc(part.id)} · ${esc(nameOf(part))}</span><span>${swatch(color)}${esc(colorName(color))}</span><strong>× ${format(qty)}</strong></div>`,
          )
          .join(""),
      );
      shown += batch.length;
      if (shown < found.length) {
        $("#stockRows").insertAdjacentHTML(
          "beforeend",
          '<button id="stockMore" class="control">More parts</button>',
        );
        $("#stockMore").onclick = next;
      }
    }
    next();
  }
  $("#checkParts").oninput = showRows;
  showRows();
}

function setCount(sets) {
  return format(sets.count) + (sets.count === 1 ? " set" : " sets");
}

function manageParts(incoming, onCancel) {
  const { loose, sets } = owned ?? {};
  openDialog(
    "My collection",
    `<div id="sources">
      <section>
        <div class="sourceRow">
          <div><h3>Loose parts</h3>${loose ? `<small>${format(loose.total)} pieces</small>` : ""}</div>
          <button class="control" id="chooseCSV">${icon("upload")}${loose ? "Replace" : "Import"} parts CSV</button>
          <input type="file" id="csvFile" accept=".csv,text/csv" hidden>
        </div>
        <p class="note">Use part numbers, Rebrickable colors and quantities.</p>
        <details><summary>Example CSV</summary><pre>Part,Color,Quantity
3001,Red,4
3003,1,2</pre></details>
        ${loose ? '<button class="removeSource" id="removeCSV">Remove loose parts</button>' : ""}
      </section>
      <section>
        <div class="sourceRow">
          <div><h3>Owned sets</h3>${sets ? `<small>${setCount(sets)} · ${format(sets.total)} pieces</small>` : ""}</div>
          <button class="control" id="chooseSets">${icon("upload")}${sets ? "Replace" : "Import"} sets CSV</button>
          <input type="file" id="setsFile" accept=".csv,text/csv" multiple hidden>
        </div>
        <p class="note">In Rebrickable, choose <strong>Export Sets → Rebrickable CSV</strong>. If you have multiple lists, select their files together here.</p>
        ${sets ? '<button class="removeSource" id="removeSets">Remove owned sets</button>' : ""}
      </section>
      <p class="note">Both lists stay in this browser. Keep your CSVs as backups.</p>
    </div>
    <p id="csvError" class="warning" role="alert" hidden></p>
    <div id="preview"></div>`,
    "importer",
  );
  const error = $("#csvError");
  function warn(message) {
    error.hidden = !message;
    error.textContent = message;
  }
  warn($("#partsWarning").textContent);

  function preview(data, source) {
    const pending = !!source;
    $("#sources").hidden = pending;
    const importingSets = source === "sets";
    const current = data[source];
    const label = importingSets ? "owned sets" : "loose parts";
    const warnings = [];
    if (importingSets && current.unknown.length)
      warnings.push(
        `Skipped ${current.unknown.length} ${current.unknown.length === 1 ? "set" : "sets"} without a catalog inventory (${current.unknown.join(", ")}).`,
      );
    if (source === "loose" && current.skipped)
      warnings.push(
        `Skipped ${format(current.skipped)} ${current.skipped === 1 ? "row" : "rows"} with unknown parts or colors (${current.examples.join(", ")}).`,
      );
    if (pending && data.sets && data.loose)
      warnings.push(
        "To avoid double-counting, check that your loose parts CSV excludes pieces from these sets.",
      );
    $("#preview").innerHTML = `
      ${
        pending
          ? `<h3>${owned?.[source] ? "Replace" : "Import"} ${label}</h3>
        <p>${importingSets ? setCount(current) + " · " : ""}${format(current.total)} pieces from this import.</p>`
          : ""
      }
      ${
        data.sets
          ? `<details class="importedSets"><summary>Review ${setCount(data.sets)}</summary>
        <div>${Array.from(
          data.sets.copies,
          ([set, qty]) =>
            `<div><span>#${esc(set.id)} · ${esc(set.name)}</span><strong>× ${format(qty)}</strong></div>`,
        ).join("")}</div></details>`
          : ""
      }
      ${importingSets ? '<p class="note">Assumes complete sets, including spares and minifigure parts. Uses the first catalog inventory for each set.</p>' : ""}
      ${warnings.map((message) => `<p class="warning">${esc(message)}</p>`).join("")}
      <h3>${stockSummary(data)}</h3>
      <input id="checkParts" type="search" placeholder="Search by part number, name or color" aria-label="Search collection">
      <div id="stockRows"></div>
      ${pending ? `<div class="actions"><button id="cancelCSV">Cancel</button><button class="primary" id="applyCSV">${owned?.[source] ? "Replace " + label : "Find sets"} ${icon("arrow")}</button></div>` : ""}`;
    showStock(data.stock);
    if (!pending) return;
    body.scrollTop = 0;
    $("#cancelCSV").onclick = onCancel ?? (() => (owned ? manageParts() : modal.close()));
    $("#applyCSV").onclick = () => {
      try {
        if (importingSets) saveOwnedSets(current.copies);
        else saveParts(current.stock);
        delete sourceWarnings[source];
      } catch {
        current.temporary = true;
        sourceWarnings[source] =
          `Couldn’t save ${label}. This import is available only in this tab. Any previous file is unchanged.`;
      }
      owned = data;
      modal.close();
      setMode(true);
    };
  }
  if (incoming) preview(incoming.data, incoming.source);
  else if (owned) preview(owned);

  function remove(source, key, label) {
    const message = owned[source].temporary
      ? "Discard this temporary import? Any previous list will stay saved."
      : `Remove ${label} from this browser? Your saved sets will stay.`;
    if (!confirm(message)) return;
    try {
      if (!owned[source].temporary) localStorage.removeItem(key);
    } catch {
      warn("Couldn’t remove this list. Check your browser storage settings.");
      return;
    }
    delete sourceWarnings[source];
    owned = source === "sets" ? combineParts(loose, null) : combineParts(null, sets);
    if (!owned) resetThresholds();
    modal.close();
    setMode(!!owned);
  }
  if (loose) $("#removeCSV").onclick = () => remove("loose", partsKey, "loose parts");
  if (sets) $("#removeSets").onclick = () => remove("sets", ownedSetsKey, "owned sets");

  $("#chooseCSV").onclick = () => $("#csvFile").click();
  $("#chooseSets").onclick = () => $("#setsFile").click();
  $("#csvFile").onchange = $("#setsFile").onchange = async (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    e.target.value = "";
    const buttons = body.querySelectorAll("#sources button");
    buttons.forEach((button) => (button.disabled = true));
    warn("");
    try {
      const incoming = await readImport(files);
      if (!error.isConnected || !modal.open) return;
      if (incoming.source === "backup") return warn("Restore JSON backups under My sets → Import CSV or JSON.");
      preview(incoming.data, incoming.source);
    } catch (err) {
      if (error.isConnected && modal.open) warn(err.message);
    } finally {
      buttons.forEach((button) => (button.disabled = false));
    }
  };
}

function scoreLabel(version) {
  const have = scores.have[version],
    needed = scores.needed[version];
  const exact = (100 * have) / needed;
  const cutoff = Number($("#abovePercent").value);
  const rounded = have === needed ? 100 : Math.min(99, Math.round(exact));
  // A qualifying score such as 80.1% must not look equal to an 80% cutoff.
  const percent = cutoff > 0 && rounded <= cutoff ? "&gt;" + cutoff : rounded;
  return `<span class="score"><span><strong>${percent || "&lt;1"}%</strong> ${format(have)} of ${format(needed)} matched</span>
    <progress value="${have}" max="${needed}"></progress></span>`;
}

function comparison(version) {
  if (version === undefined) return "<p>This set doesn’t meet your collection’s minimum match.</p>";
  const rows = [];
  let ignored = 0;
  for (const { part, color, qty } of db.inventory(version)) {
    const counts = owned.stock.get(part);
    if (!counts) {
      ignored += qty;
      continue;
    }
    const have = Math.min(qty, counts.get(color) ?? 0);
    rows.push({ part, color, qty, have, missing: qty - have });
  }
  rows.sort((a, b) => b.missing - a.missing);
  return `${scoreLabel(version)}
    <p class="note">${format(scores.needed[version] - scores.have[version])} missing · ${format(ignored)} ignored (unlisted part numbers).
    Counts include spares and minifigure parts.</p>
    <div class="comparison">${rows
      .map(
        ({ part, color, qty, have, missing }) =>
          `<div class="found">${thumb(part, color)}
        <div class="label"><strong>${esc(nameOf(part))}</strong>
          <small>#${esc(part.id)} · ${swatch(color)} ${esc(colorName(color))}</small></div>
        <div class="balance">${format(have)} of ${format(qty)}
          ${missing ? `<small>Need ${format(missing)} more</small>` : ""}</div></div>`,
      )
      .join("")}</div>`;
}
function detail(set, returnToCollection) {
  const version = matches.get(set.index);
  const parts = scores ? [] : [...new Set(selection.map((x) => x.part))];
  const id = encodeURIComponent(set.id);
  const inventoryVersion = version ?? db.data.mapping.indexOf(set.index);
  const matched =
    version === undefined
      ? []
      : parts.map((part) => {
          const inventory = db.contents(part, version);
          return `<div class="found">${thumb(part, inventory[0].color)}
      <div><strong>${esc(nameOf(part))}</strong> <small>#${esc(part.id)}</small>
      <div class="colors">${inventory.map(({ color, qty }) => `<span>${swatch(color)}${qty} × ${esc(colorName(color))}</span>`).join("")}</div></div></div>`;
        });
  openDialog(
    set.name,
    `
    ${returnToCollection ? `<button id="back">${icon("arrow")} Back to My sets</button>` : ""}
    <div class="detailPhoto">${photo(set, true)}</div>
    ${saveButton(set, true)}
    <p class="note warning" id="storageWarning" role="status" ${collection.persistent ? "hidden" : ""}>${storageWarning}</p>
    <p class="facts">${esc(number(set))} · ${esc(set.theme)} · ${set.year} · ${pieceCount(set)}</p>
    ${parts.length && version !== undefined ? "<h3>Your parts in this set</h3>" + matched.join("") : ""}
    ${scores ? comparison(version) : version === undefined ? "<p>This set doesn’t match your current parts.</p>" : ""}
    <div class="actions">
      <button class="primary" id="inventory">View unprinted parts ${icon("arrow")}</button>
      <a class="control" target="_blank" rel="noopener" href="https://www.lego.com/service/buildinginstructions/${id.split("-")[0]}">LEGO instructions ${icon("external")}</a>
    </div>`,
    "detail",
  );
  if (returnToCollection) $("#back").onclick = returnToCollection;
  $("#inventory").onclick = () => showInventory(set, inventoryVersion, returnToCollection);
}
function showInventory(set, version, returnToCollection) {
  const items = db.inventory(version).filter(({ part }) => !part.printed);
  openDialog(
    set.name,
    `
    <button id="back">${icon("arrow")} Back to set</button>
    <p class="note">Includes unprinted spare parts and minifigure components. Pick a part to ${scores ? "switch to manual search and add it there" : "add it to your search"}.</p>
    <div class="fields"><input id="query" placeholder="Search this inventory" aria-label="Search this inventory"></div>
    <div id="choices"></div>
    <button id="next" class="control">More parts</button>`,
    "browser",
  );
  partList(() => {
    const words = normalize($("#query").value).split(" ");
    return items.filter(({ part, color }) => {
      const text = part.key + " " + part.text + " " + normalize(colorName(color));
      return words.every((w) => text.includes(w));
    });
  });
  $("#back").onclick = () => detail(set, returnToCollection);
}
let noticeTimer;
document.addEventListener("click", (e) => {
  const button = e.target.closest("[data-save],[data-set]");
  if (!button) return;
  if (button.hasAttribute("data-set")) {
    const set = db.sets[button.dataset.set];
    if (!button.closest(".savedRows")) return detail(set);
    const query = $("#savedQuery").value;
    const scroll = body.scrollTop;
    return detail(set, () => showSaved(query, scroll));
  }
  const set = db.sets[button.dataset.save];
  const on = !collection.ids.has(set.id);
  collection.setSaved(set.id, on);
  updateCollection();
  if (modal.open) {
    if ($("#storageWarning")) $("#storageWarning").hidden = collection.persistent;
    return;
  }
  const notice = $("#saveNotice");
  notice.hidden = false;
  notice.textContent = collection.persistent
    ? number(set) + (on ? " saved to My sets" : " removed from My sets")
    : storageWarning;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (notice.hidden = true), collection.persistent ? 2600 : 9000);
});
window.addEventListener("storage", (e) => {
  if (collection?.persistent && (e.key === collection.key || e.key === null)) {
    collection.read();
    updateCollection();
  }
});

$("#filter").onclick = () => {
  const themes = [...new Set(db.sets.filter((s) => matches.has(s.index)).map((s) => s.theme))];
  if (filters.theme && !themes.includes(filters.theme)) themes.push(filters.theme);
  openDialog(
    "Filter sets",
    `
    <form id="filters">
      <label>Theme<select name="theme"><option value="">All themes</option>
        ${themes
          .sort()
          .map((t) => `<option ${filters.theme === t ? "selected" : ""}>${esc(t)}</option>`)
          .join("")}</select></label>
      <fieldset><legend>Release year</legend>
        <input type="number" min="1900" max="2100" name="from" aria-label="Earliest year" placeholder="From" value="${filters.from || ""}">
        <input type="number" min="1900" max="2100" name="to" aria-label="Latest year" placeholder="To" value="${filters.to || ""}">
      </fieldset>
      <fieldset><legend>Set size (pieces)</legend>
        <input type="number" min="0" name="min" aria-label="Fewest pieces" placeholder="Min" value="${filters.min || ""}">
        <input type="number" min="0" name="max" aria-label="Most pieces" placeholder="Max" value="${filters.max || ""}">
      </fieldset>
      <div class="actions"><button type="button" id="reset">Reset filters</button><button class="primary">Apply filters</button></div>
    </form>`,
    "filters",
  );
  $("#reset").onclick = () => {
    filters = {};
    modal.close();
    renderResults();
  };
  $("#filters").onsubmit = (e) => {
    e.preventDefault();
    filters = Object.fromEntries([...new FormData(e.target)].filter(([, v]) => v));
    modal.close();
    renderResults();
  };
};
function renderResults() {
  const { theme, from, to, min, max } = filters;
  results = db.sets.filter(
    (s) =>
      matches.has(s.index) &&
      (!theme || s.theme === theme) &&
      (!from || s.year >= +from) &&
      (!to || s.year <= +to) &&
      (!min || s.pieces >= +min) &&
      (!max || s.pieces <= +max),
  );
  // Keep every match available in My sets, even when hidden from suggestions.
  const before = results.length;
  if (scores && $("#hidePacks").checked) results = results.filter((set) => !set.partsPack);
  const hiddenPacks = before - results.length;
  const beforeOwned = results.length;
  if (scores && owned.sets && $("#hideOwned").checked)
    results = results.filter((set) => !owned.sets.copies.has(set));
  const hiddenOwned = beforeOwned - results.length;
  $("#packCount").hidden = !hiddenPacks;
  $("#packCount").textContent = format(hiddenPacks);
  const order = {
    best: (a, b) => scores.compare(matches.get(a.index), matches.get(b.index)),
    featured: (a, b) => (featured.get(a.id) ?? Infinity) - (featured.get(b.id) ?? Infinity),
    new: (a, b) => b.year - a.year,
    old: (a, b) => a.year - b.year,
    large: (a, b) => b.pieces - a.pieces,
    small: (a, b) => a.pieces - b.pieces,
    name: (a, b) => a.name.localeCompare(b.name),
  };
  results.sort(order[$("#sort").value]);
  const count = Object.keys(filters).length;
  $("#filter b").hidden = !count;
  $("#filter b").textContent = count;
  const labels = {
    theme,
    from: "From " + from,
    to: "Through " + to,
    min: min + "+ pieces",
    max: "Up to " + max + " pieces",
  };
  $("#applied").innerHTML = Object.keys(filters)
    .map((k) => `<button data-key="${k}">${esc(labels[k])} ${icon("x")}</button>`)
    .join("");
  $("#jump").innerHTML =
    format(results.length) + (results.length === 1 ? " set" : " sets") + icon("down");
  $("#heading").innerHTML =
    (scores || selection.length ? "Matching sets" : "Official sets") +
    ` <b>${format(results.length)}</b>`;
  $("#sets").innerHTML = "";
  shown = 0;
  showMore();
  if (!results.length) {
    if (hiddenOwned) {
      $("#sets").innerHTML = `<div class="empty"><h3>You already own all matching sets</h3>
        <button class="control" id="undo">Show owned sets</button></div>`;
      $("#undo").onclick = () => $("#hideOwned").click();
      return;
    }
    if (hiddenPacks) {
      $("#sets").innerHTML = `<div class="empty"><h3>Only parts packs and brick boxes match</h3>
        <button class="control" id="undo">Show hidden matches</button></div>`;
      $("#undo").onclick = () => $("#hidePacks").click();
      return;
    }
    if (scores && !count) {
      const lower = +$("#minimum").value > 1 || +$("#abovePercent").value > 0;
      $("#sets").innerHTML = `<div class="empty"><h3>No matching sets</h3>
        <p>${lower ? "Try a lower piece count or percentage." : "No pieces match both part number and color."}</p>
        <button class="control" id="undo">${lower ? "Reset minimums" : "Manage CSV"}</button></div>`;
      $("#undo").onclick = () => {
        if (!lower) return manageParts();
        resetThresholds();
        update();
      };
      return;
    }
    $("#sets").innerHTML =
      `<div class="empty"><img src="assets/brick.svg" width="50" alt=""><h3>No matching sets</h3>
    <p>${count ? "Try removing a filter." : "Try any color, reduce a quantity or remove a part."}</p>
    <button class="control" id="undo">${count ? "Reset filters" : "Remove last part"}</button></div>`;
    $("#undo").onclick = () => {
      if (count) filters = {};
      else selection.pop();
      update();
    };
  }
}
function showMore() {
  const next = results.slice(shown, shown + 24);
  $("#sets").insertAdjacentHTML("beforeend", next.map(card).join(""));
  shown += next.length;
  $("#more").hidden = shown >= results.length;
}
$("#applied").onclick = (e) => {
  const button = e.target.closest("button");
  if (button) {
    delete filters[button.dataset.key];
    renderResults();
  }
};
$("#jump").onclick = () => $(".results").scrollIntoView({ block: "start" });
$("#more").onclick = showMore;
$("#sort").onchange = renderResults;
for (const key of ["list", "grid"]) {
  $("#" + key).onclick = () => {
    $("#sets").classList.toggle("rows", key === "list");
    for (const name of ["list", "grid"])
      $("#" + name).setAttribute("aria-pressed", String(name === key));
  };
}
async function init() {
  try {
    const [data, bytes] = await Promise.all([
      decompress(window.catalog).then((r) => r.json()),
      decompress(window.inventories).then((r) => r.arrayBuffer()),
    ]);
    window.catalog = window.inventories = null;
    db = new BrickIndex(data, new Uint8Array(bytes));
    collection = new SetCollection(db.sets);
    updateCollection();
    $("#date").textContent = " · " + data.date;
    let loose, sets;
    try {
      const stored = localStorage.getItem(partsKey);
      if (stored) loose = parseParts(stored, db);
    } catch {
      sourceWarnings.loose = "Couldn’t read saved loose parts.";
    }
    try {
      const stored = localStorage.getItem(ownedSetsKey);
      if (stored) sets = parseOwnedSets([stored], db);
      owned = combineParts(loose, sets);
    } catch {
      sourceWarnings.sets = "Couldn’t read owned sets.";
      owned = combineParts(loose, null);
    }
    setMode(!!owned);
    for (const id of ["search", "filter", "sort", "browse", "saved", "matchCSV"])
      $("#" + id).disabled = false;
  } catch (error) {
    console.error(error);
    $("#heading").textContent = "Couldn’t open the catalog";
    $("#sets").innerHTML =
      "<p>Open this app in a current browser and keep both catalog files alongside index.html.</p>";
  }
}
document.addEventListener("DOMContentLoaded", init);
