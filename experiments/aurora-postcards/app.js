import { PRESETS, DEFAULT_SETTINGS, STORAGE_KEY, MAX_FAVOURITES, normaliseSettings, settingsKey, applyPreset, randomSeed, hashSeed } from './settings.js';
import { AuroraRenderer } from './renderer.js';

const $ = id => document.getElementById(id);
let settings = { ...DEFAULT_SETTINGS };
let favourites = [];
let renderer;
let statusTimer;
let persistenceWarning = false;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let paused = reducedMotion.matches;

function announce(message) {
  clearTimeout(statusTimer); $('status').textContent = message; $('status').classList.add('visible');
  statusTimer = setTimeout(() => $('status').classList.remove('visible'), 4200);
}
function readStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (data.version !== 1) throw new Error('Unsupported saved data');
    settings = normaliseSettings(data.current) || { ...DEFAULT_SETTINGS };
    if (Array.isArray(data.favourites)) {
      const seen = new Set();
      favourites = data.favourites.flatMap(entry => {
        const saved = normaliseSettings(entry?.settings);
        if (!saved || seen.has(settingsKey(saved))) return [];
        seen.add(settingsKey(saved));
        const thumbnail = typeof entry.thumbnail === 'string' && /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(entry.thumbnail) && entry.thumbnail.length < 100000 ? entry.thumbnail : null;
        return [{ settings: saved, thumbnail }];
      }).slice(0, MAX_FAVOURITES);
    }
  } catch { persistenceWarning = true; }
}
function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, current: settings, favourites })); return true; }
  catch { announce('Browser storage is unavailable or full. Changes are kept only for this visit.'); return false; }
}
function syncFavourite() {
  const saved = favourites.some(entry => settingsKey(entry.settings) === settingsKey(settings));
  $('favourite').setAttribute('aria-pressed', String(saved));
  $('favourite-icon').textContent = saved ? '★' : '☆'; $('favourite-text').textContent = saved ? 'Favourited' : 'Favourite';
}
function syncMotion() {
  const still = paused || settings.speed === 0;
  $('pause').setAttribute('aria-pressed', String(paused));
  $('pause-text').textContent = paused ? 'Play' : 'Pause'; $('pause-icon').textContent = paused ? '▷' : 'Ⅱ';
  $('motion-label').textContent = still ? 'STILL SKY' : 'LIVE SKY'; $('motion-dot').classList.toggle('paused', still);
}
function syncControls() {
  const preset = PRESETS[settings.preset];
  document.querySelector(`input[name="preset"][value="${settings.preset}"]`).checked = true;
  $('seed').value = settings.seed; $('intensity').value = settings.intensity; $('speed').value = settings.speed; $('reflection').checked = settings.reflection;
  $('intensity-value').value = `${settings.intensity}%`; $('speed-value').value = `${settings.speed.toFixed(1)}×`;
  $('scene-title').textContent = preset.name; $('scene-note').textContent = preset.note;
  $('postcard-seed').textContent = (hashSeed(settings.seed) % 100000).toString().padStart(5, '0');
  $('aurora').setAttribute('aria-label', `${preset.name}: ${settings.reflection ? 'northern lights reflected in a lake below' : 'northern lights above'} a generated Arctic mountain landscape. Seed ${settings.seed}.`);
  syncFavourite(); syncMotion();
}
function update(next, resetTime = false, save = true) {
  settings = next; renderer?.setSettings(settings, resetTime); syncControls(); if (save) persist();
}
function drawCollection() {
  $('favourites').replaceChildren(); $('favourite-count').textContent = String(favourites.length).padStart(2, '0');
  $('empty-collection').hidden = favourites.length > 0;
  favourites.forEach((entry, index) => {
    const item = document.createElement('li'); item.className = 'favourite-card';
    const restore = document.createElement('button'); restore.type = 'button'; restore.className = 'restore-favourite';
    restore.setAttribute('aria-label', `Restore ${PRESETS[entry.settings.preset].name}, seed ${entry.settings.seed}`);
    if (entry.thumbnail) { const image = document.createElement('img'); image.src = entry.thumbnail; image.alt = ''; image.loading = 'lazy'; restore.append(image); }
    else { const placeholder = document.createElement('span'); placeholder.className = 'favourite-placeholder'; restore.append(placeholder); }
    const copy = document.createElement('span'); copy.className = 'favourite-copy';
    const name = document.createElement('strong'); name.textContent = PRESETS[entry.settings.preset].name;
    const seed = document.createElement('small'); seed.textContent = entry.settings.seed;
    copy.append(name, seed); restore.append(copy);
    restore.addEventListener('click', () => { update({ ...entry.settings }, true); announce('Your saved night is back.'); });
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'remove-favourite'; remove.textContent = '×'; remove.setAttribute('aria-label', `Remove favourite ${entry.settings.seed}`);
    remove.addEventListener('click', () => { favourites.splice(index, 1); persist(); drawCollection(); syncFavourite(); $('favourite').focus(); });
    item.append(restore, remove); $('favourites').append(item);
  });
}
function showError(message) {
  $('render-error').hidden = false; $('render-error-detail').textContent = message;
  for (const id of ['pause', 'save-image', 'favourite']) $(id).disabled = true;
}
function clearError() {
  $('render-error').hidden = true;
  for (const id of ['pause', 'save-image', 'favourite']) $(id).disabled = false;
}
readStorage(); syncControls(); drawCollection();
try { renderer = new AuroraRenderer($('aurora'), settings, { onError: showError, onRestore: clearError }); renderer.setPaused(paused); }
catch (error) { showError(error.message); }
if (persistenceWarning) announce('Saved settings could not be read. Starting with a fresh sky.');
$('retry-render').addEventListener('click', () => location.reload());
document.querySelectorAll('input[name="preset"]').forEach(input => input.addEventListener('change', () => update(applyPreset(settings, input.value), true)));
$('new-night').addEventListener('click', () => { update({ ...settings, seed: randomSeed() }, true); announce('A new night, just for you.'); });
$('seed-form').addEventListener('submit', event => {
  event.preventDefault(); const seed = $('seed').value.trim();
  if (!seed) { $('seed').setCustomValidity('Enter a word or number for this night.'); $('seed').reportValidity(); return; }
  update({ ...settings, seed }, true); announce('Night seed applied.');
});
$('seed').addEventListener('input', () => $('seed').setCustomValidity(''));
for (const id of ['intensity', 'speed']) {
  $(id).addEventListener('input', () => update({ ...settings, [id]: Number($(id).value) }, false, false));
  $(id).addEventListener('change', persist);
}
$('reflection').addEventListener('change', () => update({ ...settings, reflection: $('reflection').checked }));
$('pause').addEventListener('click', () => { paused = !paused; renderer?.setPaused(paused); syncMotion(); });
reducedMotion.addEventListener('change', event => { if (event.matches) { paused = true; renderer?.setPaused(true); syncMotion(); } });
$('favourite').addEventListener('click', () => {
  const key = settingsKey(settings), existing = favourites.findIndex(entry => settingsKey(entry.settings) === key);
  if (existing >= 0) { favourites.splice(existing, 1); const saved = persist(); drawCollection(); syncFavourite(); if (saved) announce('Night removed from your collection.'); return; }
  if (favourites.length >= MAX_FAVOURITES) { announce(`Your collection holds ${MAX_FAVOURITES} nights. Remove one to make room.`); return; }
  let thumbnail = null;
  try {
    const capture = renderer.capture(), preview = document.createElement('canvas'); preview.width = 320; preview.height = Math.round(320*capture.height/capture.width);
    preview.getContext('2d').drawImage(capture, 0, 0, preview.width, preview.height); thumbnail = preview.toDataURL('image/jpeg', .7);
  } catch { /* A saved seed remains usable if a thumbnail is unavailable. */ }
  favourites.unshift({ settings: { ...settings }, thumbnail }); const saved = persist(); drawCollection(); syncFavourite();
  if (saved) announce('Night saved to your collection.');
});
$('save-image').addEventListener('click', async () => {
  $('save-image').disabled = true;
  try {
    const capturedSettings = { ...settings };
    const capture = renderer.capture();
    const blob = await new Promise(resolve => capture.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('The browser could not export this image. Please try again.');
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    const seed = capturedSettings.seed.replace(/[^a-z0-9_-]/gi, '-').slice(0, 64) || 'night';
    link.href = url; link.download = `aurora-${capturedSettings.preset}-${seed}.png`; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000); announce('Your postcard is ready to keep.');
  } catch (error) { announce(error.message); }
  finally { $('save-image').disabled = !!renderer?.lost || !renderer; }
});
