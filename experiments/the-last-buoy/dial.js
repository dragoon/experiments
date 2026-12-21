import { aligned } from './line.js'

const canvas = document.querySelector('#dial')
const pen = canvas.getContext('2d')
const cue = document.querySelector('#cue')
const pull = document.querySelector('#pull')
const label = document.querySelector('#subject')
const tau = 2 * Math.PI
const brass = '#ffce73'
const salt = '#eaffef'
const mint = '#78ffdc'
const rust = '#ff7554'
const ink = '#04202adc'
const etch = '#cdf9f3a3'

function arc(radius, start, end, color, width) {
  if (end <= start) return
  pen.beginPath()
  pen.arc(0, 0, radius, (start - 0.25) * tau, (end - 0.25) * tau)
  pen.strokeStyle = color
  pen.lineWidth = width
  pen.stroke()
}
function marks(count, radius, size, color, start = 0, end = 1) {
  pen.save()
  pen.rotate(start * tau)
  pen.fillStyle = color
  for (let i = 0; i < count; i++) {
    const major = i % 5 === 0
    pen.fillRect(major ? -1 : -0.65, -radius, major ? 2 : 1.3, major ? size : size * 0.46)
    pen.rotate((tau * (end - start)) / count)
  }
  pen.restore()
}
function diamond(x, y, r, color) {
  pen.save()
  pen.translate(x, y)
  pen.rotate(Math.PI / 4)
  pen.fillStyle = color
  pen.fillRect(-r, -r, r * 2, r * 2)
  pen.restore()
}
function pulse(age, color) {
  if (age >= 0.5 || age < 0) return
  pen.save()
  pen.globalAlpha = 1 - age * 2
  arc(137 + age * 88, 0, 1, color, 3)
  pen.restore()
}

function winch(a) {
  const lifting = a.mode === 'lift'
  const hit = aligned(a)
  const missed = a.elapsed - a.miss < 0.44
  const color = missed ? rust : lifting ? mint : brass
  const left = a.gate - a.width,
    right = a.gate + a.width
  // Brass ratchet, engraved graduations and the illuminated capture shoe.
  arc(148, 0, 1, ink, 20)
  arc(160, 0, 1, '#ffe7acaa', 1.5)
  arc(137, 0, 1, etch, 1)
  marks(100, 156, 14, '#a9c8bd')
  arc(148, left, right, color, 17)
  arc(148, left + 0.002, right - 0.002, hit ? '#fff9ca' : '#a25b22', 9)
  arc(166, left, right, color, 2)
  for (const at of [left, right]) {
    pen.save()
    pen.rotate(at * tau)
    pen.fillStyle = color
    pen.fillRect(-2, -170, 4, 36)
    pen.restore()
  }
  pen.save()
  pen.rotate(a.gate * tau)
  diamond(0, -148, 4, ink)
  pen.restore()
  // A white handle with a short fading trail. It locks while the load rises.
  if (!lifting)
    for (let i = 0; i < 15; i++) {
      pen.globalAlpha = (15 - i) / 16
      arc(148, a.needle - 0.007 * (i + 1), a.needle - 0.007 * i, salt, 3)
    }
  pen.globalAlpha = 1
  pen.save()
  pen.rotate(a.needle * tau)
  pen.beginPath()
  pen.moveTo(0, -123)
  pen.lineTo(-10, -143)
  pen.lineTo(-5, -175)
  pen.lineTo(5, -175)
  pen.lineTo(10, -143)
  pen.closePath()
  pen.strokeStyle = ink
  pen.lineWidth = 4
  pen.stroke()
  pen.fillStyle = missed ? rust : lifting ? mint : salt
  pen.fill()
  diamond(0, -148, 3.7, ink)
  pen.restore()
  for (let i = 0; i < a.steps; i++) {
    const x = (i - (a.steps - 1) / 2) * 21
    diamond(x, 106, 6, ink)
    diamond(x, 106, 4.2, i < a.lifts ? mint : salt)
    if (i >= a.lifts) diamond(x, 106, 2.8, ink)
  }
  if (lifting) pulse(a.age, mint)
  pulse(a.elapsed - a.miss, rust)
  return [missed ? 'Slipped' : lifting ? 'Hauling' : hit ? 'Pull!' : 'Tap on gold', hit ? salt : color]
}

function fishing(a) {
  const waiting = a.mode === 'wait'
  const bite = waiting && a.bit
  const load = a.strain
  const color = a.surging || load > 0.7 ? rust : a.windup ? brass : mint
  // The upper line is reeled in from both ends. The two bows measure strain.
  for (const side of [-1, 1]) {
    pen.save()
    pen.scale(side, 1)
    arc(149, 0.097, 0.405, ink, 10)
    marks(35, 154, 12, etch, 0.1, 0.404)
    arc(139, 0.098, 0.16, rust, 3)
    arc(149, 0.405 - 0.308 * load, 0.405, color, 7)
    arc(161, 0.095, 0.197, color, 1.8)
    arc(161, 0.303, 0.405, color, 1.8)
    if (!waiting) {
      pen.rotate((0.405 - 0.308 * load) * tau)
      diamond(0, -149, 5, color)
    }
    pen.restore()
  }
  if (waiting) {
    const r = bite ? 114 + 3 * Math.sin(19 * a.age) : 116 + 60 * (1 - a.age / a.bite)
    for (const start of [-0.075, 0.425]) {
      arc(r, start, start + 0.15, bite ? brass : etch, 3)
      arc(114, start, start + 0.15, brass, 1)
    }
    if (bite) pulse(a.age - a.bite, brass)
    if (a.held) return ['Release', brass]
    if (a.elapsed - a.miss < 0.48) return ['Too soon', rust]
    return bite ? ['Hook!', brass] : ['Wait for a bite', salt]
  }
  arc(149, -0.08, 0.08, ink, 8)
  arc(149, -0.08, -0.08 + 0.16 * a.progress, mint, 5)
  for (let i = 0; i < 5; i++) diamond(18 * (i - 2), 117, 3.4, i < Math.floor(a.progress * 5) ? mint : ink)
  pulse(a.age, mint)
  if (a.surging || load > 0.7 || a.windup) return [a.held ? 'Release!' : 'Let it run', color]
  return [a.held ? 'Reeling' : 'Hold to reel', mint]
}

export function drawDial(a, event) {
  const size = Math.min(1300, Math.ceil(canvas.clientWidth * 2))
  if (size !== canvas.width) canvas.width = canvas.height = size
  pen.setTransform(size / 400, 0, 0, size / 400, size / 2, size / 2)
  pen.clearRect(-200, -200, 400, 400)
  pen.save()
  pen.globalAlpha = Math.min(1, a.elapsed * 6)
  pen.shadowColor = '#001820'
  pen.shadowBlur = size * 0.009
  const caught = event?.id === 4 && !event.resolved
  let [text, color] = a.fish ? fishing(a) : winch(a)
  if (caught) {
    // The extra tug interrupts the ordinary control cue.
    text = 'A second pull'
    color = brass
    pulse(event.age % 0.75, brass)
  }
  pen.restore()
  const idle =
    (a.mode === 'wait' && !a.bit) ||
    a.mode === 'lift' ||
    (a.fish && (a.surging || a.windup || a.strain > 0.7))
  pull.classList.toggle('idle', caught || Boolean(idle))
  if (cue.textContent !== text) {
    cue.textContent = text
    pull.setAttribute('aria-label', text)
  }
  cue.style.color = color
  if (label.textContent !== a.label) label.textContent = a.label
}
