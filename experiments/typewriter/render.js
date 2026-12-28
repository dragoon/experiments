import { columns, rowsPerPage } from './sheet.js';

const get = id => document.getElementById(id);
const ink = get('ink'), paper = get('paper'), ruler = get('ruler').firstElementChild;
const margin = 4;
const sheetColumns = columns + 2 * margin;
// Measure the paper and both margins in character pitches.
const topMargin = 6, bottomMargin = 4.5, spacing = 2.25;
const pageHeight = topMargin + (rowsPerPage - 1) * spacing + bottomMargin;
const carriageShare = 1 / 3;
let pitch, baseline, width, scale, texture;
let travel, screenCenter, lightTop;

function tile(size, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  return canvas;
}

// Blend grain at several scales, with sparse longer fibers in the paper stock.
export function materials() {
  let state = 1971;
  function random() {
    state = Math.imul(state, 1664525) + 1013904223 >>> 0;
    return state / 4294967296;
  }
  texture = tile(512, (ctx, size) => {
    ctx.fillStyle = '#fff1d9';
    ctx.fillRect(0, 0, size, size);
    for (const step of [1, 2, 4, 8, 16, 32, 64]) {
      const grain = tile(size / step, (g, n) => {
        const im = g.createImageData(n, n);
        for (let i = 0; i < im.data.length; i += 4) {
          im.data.fill(255 * random(), i, i + 3);
          im.data[i + 3] = 255;
        }
        g.putImageData(im, 0, 0);
      });
      ctx.globalAlpha = .047 / Math.pow(step, .67);
      ctx.drawImage(grain, 0, 0, size, size);
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 20000; i++) {
      ctx.strokeStyle = random() > .43 ? '#fff9e652' : '#8858281a';
      ctx.lineWidth = random() * .85 + .25;
      const x = random() * size, y = random() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 7 * random() - 3.5, y + 6 * random() - 3);
      ctx.stroke();
    }
  });
  const stock = 'url(' + texture.toDataURL() + ')';
  document.body.style.setProperty('--stock', stock);
  const metal = tile(256, (ctx, size) => {
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = random() < .5 ? '#fff4eb1f' : '#1a130e16';
      ctx.fillRect(random() * size, random() * size, random() * 40, .6);
    }
  });
  const fabric = tile(192, (ctx, size) => {
    for (let y = 0; y < size; y += 2) {
      for (let x = y % 4; x < size; x += 4) {
        ctx.fillStyle = '#05030660';
        ctx.fillRect(x, y, 2, 2);
        ctx.fillStyle = 'rgba(255,220,180,' + random() * .19 + ')';
        ctx.fillRect(x + 2, y, 1.7, 1.3);
      }
    }
  });
  document.body.style.setProperty('--brush', 'url(' + metal.toDataURL() + ')');
  document.body.style.setProperty('--weave', 'url(' + fabric.toDataURL() + ')');
}

function surface(canvas, w, h) {
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  return ctx;
}

export function resize() {
  scale = Math.min(devicePixelRatio, 2);
  const base = get('hardware').offsetHeight;
  screenCenter = innerWidth / 2;
  // Budget space for the full sheet, its horizontal travel and two outer gutters.
  pitch = Math.min(20, innerWidth * .92 / (sheetColumns + columns * carriageShare));
  get('sheet').style.width = sheetColumns * pitch + 'px';
  ink.style.left = (margin - .5) * pitch + 'px';
  paper.style.height = pageHeight * pitch + 'px';
  baseline = innerHeight - base - Math.round(base * .27);
  lightTop = innerHeight - base * 1.9;
  // Bring the black half of the ribbon over the print line at contact.
  travel = base * .6 + pitch * 1.25;
  width = pitch * (columns + 2);
  surface(ink, width, pageHeight * pitch);
  get('cursor').style.bottom = innerHeight - baseline - 8 + 'px';
  document.body.style.setProperty('--pitch', pitch + 'px');
  const h = get('ruler').offsetHeight;
  const marks = document.createElement('canvas');
  const ctx = surface(marks, innerWidth + width, h);
  ctx.font = 'bold ' + Math.min(14, h * .31) + 'px Courier, monospace';
  ctx.textAlign = 'center';
  const half = Math.ceil(innerWidth / (2 * pitch));
  for (let i = -half; i <= columns + half; i++) {
    const x = innerWidth / 2 + pitch * i;
    const marked = i % 5 === 0;
    ctx.fillStyle = i === columns - 6 || i === columns ? '#a61e0c' : '#362f26';
    ctx.fillRect(x - .75, h * .14, 1.5, h * (marked ? .34 : .21));
    if (marked && i >= 0 && i <= columns) ctx.fillText(i, x, h * .82);
  }
  ruler.src = marks.toDataURL();
  ruler.style.width = marks.style.width;
}

function printLine(ctx, row, index, y, step) {
  ctx.fillStyle = '#241f1b';
  ctx.textAlign = 'center';
  ctx.font = step * 1.63 + 'px Elite, Courier, monospace';
  row.forEach((char, i) => {
    if (char === ' ') return;
    // Position-dependent variation survives scrolling, reload and export.
    const seed = Math.imul(index * columns + i + 1, 0x9e3779b1) >>> 0;
    ctx.globalAlpha = .82 + (seed % 19) / 110;
    ctx.fillText(char, step * (i + 1), y + ((seed >>> 24) / 255 - .5) * step * .08, step * 1.12);
  });
  ctx.globalAlpha = 1;
}

function printPage(ctx, sheet, page, size) {
  sheet.pageRows(page).forEach((row, i) =>
    printLine(ctx, row, page * rowsPerPage + i, (topMargin + i * spacing) * size, size));
}

export function paint(sheet, lastOnly = false) {
  const ctx = ink.getContext('2d');
  if (lastOnly) {
    const y = (topMargin + sheet.pageLine * spacing) * pitch;
    ctx.clearRect(0, y - spacing * pitch * .77, width, spacing * pitch);
    printLine(ctx, sheet.rows.at(-1), sheet.line, y, pitch);
  } else {
    ctx.clearRect(0, 0, width, pageHeight * pitch);
    printPage(ctx, sheet, sheet.page, pitch);
    get('position').textContent = `Page ${sheet.page + 1} · Line ${sheet.pageLine + 1}/${rowsPerPage}`;
  }
  get('invitation').hidden = !sheet.empty;
}

// During a page change the old sheet clears the roller before the new one enters.
export function pageTravel(direction) {
  return direction > 0 ? (baseline / pitch + bottomMargin) / spacing
    : -((innerHeight - baseline) / pitch + topMargin) / spacing;
}

export function move(column, line, feed = 0, lift = 0, hit = 0, correcting = false) {
  // Follow two thirds of the carriage travel with the camera. Relative to the
  // guide, the paper and ruler still advance by exactly one pitch per strike.
  const offset = (column - (columns - 1) / 2) * pitch;
  const camera = offset * (1 - carriageShare);
  const firstMark = camera - column * pitch;
  get('sheet').style.transform = 'translateX(' + (-offset * carriageShare) + 'px)';
  get('strike').style.transform = 'translateX(' + camera + 'px)';
  get('cursor').style.transform = 'translateX(' + camera + 'px)';
  ruler.style.transform = 'translateX(' + (firstMark - screenCenter) + 'px)';
  const top = baseline - (topMargin + (line + feed) * spacing) * pitch;
  paper.style.transform = 'translateY(' + top + 'px)';
  get('light').style.transform = 'translateY(' + (lightTop - top) + 'px)';
  const bend = Math.atan2(lift * travel, screenCenter * 1.5 - 22);
  get('band').style.setProperty('--bend', bend + 'rad');
  get('band').style.transform = 'translateY(' + (-lift * travel) + 'px)';
  get('hammer').style.transform = 'translate(-50%, ' + (100 - hit * 126) + '%)';
  get('white').style.opacity = correcting ? lift : 0;
}

export function imageOf(sheet) {
  const canvas = document.createElement('canvas');
  const gap = 1;
  const height = (sheet.page + 1) * pageHeight + sheet.page * gap;
  const size = Math.min(30, Math.floor(16000 / height));
  if (size < 5) throw new Error('Sheet too long');
  canvas.width = sheetColumns * size;
  canvas.height = height * size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = ctx.createPattern(texture, 'repeat');
  for (let page = 0; page <= sheet.page; page++) {
    ctx.save();
    ctx.translate(0, page * (pageHeight + gap) * size);
    ctx.fillRect(0, 0, canvas.width, pageHeight * size);
    ctx.translate((margin - .5) * size, 0);
    ctx.globalCompositeOperation = 'multiply';
    printPage(ctx, sheet, page, size);
    ctx.restore();
  }
  return canvas;
}
