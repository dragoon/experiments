import { columns, Sheet } from './sheet.js';
import { paint, move, resize } from './render.js';
import { sound } from './audio.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const waiting = [];
let visible, frame, timer, active, lastInput = 0, interval = 100;
const ramp = x => Math.max(0, Math.min(1, x));
const ease = x => x * x * (3 - 2 * x);

export function reset(sheet) {
  cancelAnimationFrame(frame);
  clearTimeout(timer);
  active = null;
  waiting.length = 0;
  visible = new Sheet(sheet.text());
  resize();
  paint(visible);
  move(visible.column, visible.line);
}

export function enqueue(edit) {
  if (!edit) return;
  const now = performance.now();
  interval = Math.min(100, now - lastInput);
  lastInput = now;
  if (edit.reverse) waiting.push({ kind: 'reverse', column: columns, at: now });
  waiting.push({ ...edit, at: now });
  if (edit.kind === 'print' && edit.column === columns - 1) {
    waiting.push({ kind: 'return', column: columns, at: now });
  }
  if (!active) {
    begin(now);
    schedule();
  }
}

function begin(now) {
  const edit = waiting.shift();
  const travel = edit.kind === 'return' || edit.kind === 'reverse';
  const speed = Math.max(32, Math.min(90, interval * .95, 90 / (1 + waiting.length * .5)));
  const duration = travel ? (reduced.matches ? 60 : 105 + edit.column * 2.6) : speed;
  const impact = edit.kind === 'erase' ? .63 : .23;
  active = { ...edit, start: now, duration, impact, struck: false, stepped: false };
  if (travel) sound('return', duration / 1000);
  if (edit.kind === 'erase') sound('back');
}

// Some browsers throttle animation frames even with the tab in view.
// Keep impact and completion deadlines independent of the refresh rate.
function schedule() {
  const e = active;
  const beforeImpact = !e.struck && (e.kind === 'erase' || e.kind === 'print');
  const deadline = e.start + e.duration * (beforeImpact ? e.impact : 1);
  frame = requestAnimationFrame(() => {
    clearTimeout(timer);
    tick(performance.now());
  });
  timer = setTimeout(() => {
    cancelAnimationFrame(frame);
    tick(performance.now());
  }, Math.ceil(deadline - performance.now()));
}

function tick(now) {
  // Preserve time already spent in the queue if a frame missed multiple strikes.
  while (active) {
    const end = active.start + active.duration;
    animate(active, ramp((now - active.start) / active.duration));
    if (now < end) {
      schedule();
      return;
    }
    active = null;
    if (waiting.length) begin(Math.max(end, waiting[0].at));
  }
  move(visible.column, visible.line);
}

function animate(e, t) {
  const smooth = x => reduced.matches ? Number(x >= .5) : ease(x);
  if (e.kind === 'return' || e.kind === 'reverse') {
    const progress = e.kind === 'return' ? 1 : -1;
    const x = e.column * (progress === 1 ? 1 - smooth(t) : smooth(t));
    move(x, visible.line, progress * smooth(ramp(t * 1.35)));
    if (t === 1) {
      if (progress === 1) visible.rows.push([]);
      else visible.rows.pop();
      paint(visible);
    }
  } else {
    const erase = e.kind === 'erase';
    const space = (erase ? e.erased : e.key) === ' ';
    const { impact } = e;
    // Show contact for a frame even when a fast stroke spans only two frames.
    const stroke = e.struck ? ramp((t - impact) / .38) : 0;
    const reach = erase ? ramp((t - .36) / .27) : ramp(t / impact);
    const lift = space || reduced.matches ? 0 : Math.min(reach, 1 - stroke);
    const advance = smooth(ramp((t - (erase ? 0 : .52)) / .42));
    const column = e.column + (erase ? 1 - advance : (e.struck ? advance : 0));
    move(column, visible.line, 0, lift, lift * lift, erase);
    if (t >= impact && !e.struck) {
      e.struck = true;
      const row = visible.rows.at(-1);
      if (erase) row.pop();
      else row.push(e.key);
      paint(visible, true);
      if (!space) sound(erase ? 'correct' : 'print');
      else if (!erase) sound('space');
      if (!erase && visible.column === columns - 6) sound('bell');
    }
    if (!e.stepped && t >= .65 && !space && !erase) {
      sound('step');
      e.stepped = true;
    }
  }
}
