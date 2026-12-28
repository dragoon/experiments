import { Sheet, characters } from './sheet.js';
import { enqueue, reset } from './motion.js';
import { enableSound, mute } from './audio.js';
import { imageOf, materials } from './render.js';

const get = id => document.getElementById(id);
const input = get('input'), menu = get('formats');
const storageKey = 'typewriter.sheet.v1';
const muteKey = 'typewriter.mute';
let sheet = new Sheet();
let muted = false;
let storageError = false;

function warn(message) {
  get('status').textContent = message;
}
function unavailable() {
  storageError = true;
  warn('Autosave unavailable. Export your pages before leaving.');
}
try {
  sheet = new Sheet(localStorage.getItem(storageKey) || '');
  muted = localStorage.getItem(muteKey) === 'true';
} catch { unavailable(); }

function save() {
  try {
    localStorage.setItem(storageKey, sheet.text());
    if (storageError) warn('');
    storageError = false;
  } catch { unavailable(); }
}

function type(keys) {
  if (!keys.length) return;
  enableSound();
  const paste = keys.length > 30;
  for (const key of keys) {
    const edit = sheet.edit(key);
    if (!paste) enqueue(edit);
  }
  if (paste) reset(sheet);
  save();
}

function readInput() {
  if (!input.value) return;
  const text = input.value.replaceAll('\t', '    ').replace(/\r\n?/g, '\n');
  input.value = '';
  type(characters(text));
}

input.addEventListener('input', event => {
  if (!event.isComposing) readInput();
});
input.addEventListener('compositionend', () => queueMicrotask(readInput));
input.addEventListener('keydown', event => {
  if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === 'Backspace' || event.key === 'Enter') {
    event.preventDefault();
    type([event.key === 'Enter' ? '\n' : 'Backspace']);
  }
});

function focusSheet() {
  input.focus({ preventScroll: true });
}
get('machine').onclick = focusSheet;
window.addEventListener('pointerdown', enableSound, { once: true });
window.addEventListener('resize', () => reset(sheet));
window.addEventListener('pageshow', focusSheet);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) reset(sheet);
});

function toggleIcon(id, active, label) {
  const button = get(id);
  button.classList.toggle('active', active);
  button.title = label;
  button.setAttribute('aria-label', label);
}
function updateSound() {
  mute(muted);
  toggleIcon('sound', muted, muted ? 'Enable sound' : 'Mute sound');
}
get('sound').onclick = () => {
  muted = !muted;
  updateSound();
  try { localStorage.setItem(muteKey, muted); } catch { unavailable(); }
  focusSheet();
};

get('full').hidden = !document.fullscreenEnabled;
get('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { warn('Full screen is unavailable in this window.'); }
  focusSheet();
};
document.onfullscreenchange = () => {
  const active = !!document.fullscreenElement;
  toggleIcon('full', active, active ? 'Exit full screen' : 'Full screen');
};

get('new').onclick = () => {
  get('confirm').returnValue = '';
  get('confirm').showModal();
};
get('confirm').onclose = () => {
  if (get('confirm').returnValue === 'new') {
    sheet = new Sheet();
    reset(sheet);
    save();
  }
  focusSheet();
};
get('review').onclick = () => {
  const preview = get('preview');
  const pages = get('pages');
  pages.replaceChildren();
  for (let page = 0; page <= sheet.page; page++) {
    const pre = document.createElement('pre');
    pre.textContent = sheet.empty ? 'Blank sheet' : sheet.pageRows(page).map(row => row.join('')).join('\n');
    pages.append(pre);
  }
  preview.showModal();
  pages.scrollTop = 0;
};
get('close').onclick = () => get('preview').close();
get('preview').onclose = focusSheet;

function toggleMenu(open) {
  menu.hidden = !open;
  get('export').setAttribute('aria-expanded', String(open));
  if (open) get('png').focus();
  else focusSheet();
}
get('export').onclick = () => toggleMenu(menu.hidden);
document.addEventListener('pointerdown', event => {
  if (!menu.hidden && !event.target.closest('#downloads')) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (!menu.hidden && event.key === 'Escape') toggleMenu(false);
});

function download(blob, extension) {
  if (!blob) return warn('Image unavailable. Try exporting plain text.');
  const link = document.createElement('a');
  link.download = 'typewriter-' + new Date().toISOString().slice(0, 10) + '.' + extension;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
get('txt').onclick = () => {
  download(new Blob([sheet.text()], { type: 'text/plain;charset=utf-8' }), 'txt');
  toggleMenu(false);
};
get('png').onclick = () => {
  try {
    imageOf(sheet).toBlob(blob => download(blob, 'png'));
  } catch { warn('Too many pages for one image. Export plain text instead.'); }
  toggleMenu(false);
};

materials();
updateSound();
reset(sheet);
focusSheet();
document.fonts.load('30px Elite').then(() => reset(sheet));
