import { campaign, depthLimit, slots, unload } from './campaign.js'
import { relays } from './catalog.js'
import { advanceLine } from './line.js'
import { calm, signals } from './signals.js'

// Coordinates are meters. Positive y points down from the surface.
export const home = { x: -7, y: 12, z: 4, name: 'Home buoy' }
export const range = 75
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

export function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// The mesh and collision queries share a triangular height field.
export const bounds = { minX: -152, maxX: 416, minZ: -440, maxZ: 280, cell: 2 }
const columns = (bounds.maxX - bounds.minX) / bounds.cell + 1
const bed = []
const random = randomStream(221)

// Each leg ends at a suspended charging buoy. The depth column describes the
// bottom along the route, which also shapes the banks on either side.
const course = [
  [-7, 4, 19],
  [0, -16, 20],
  [-43, -82, 28],
  [-16, -186, 36],
  [-76, -265, 35, 'Kelp mooring'],
  [25, -328, 41],
  [148, -364, 54],
  [254, -295, 65],
  [324, -204, 67, 'Sounding mooring'],
  [313, -89, 83],
  [320, 49, 109],
  [225, 137, 124],
  [145, 203, 106, 'Trench mooring'],
  [38, 139, 57]
]
export const track = course.map(([x, z, depth, name]) => ({ x, z, depth, name }))

function sample(x, z) {
  let bank = Infinity
  let depth = 0
  for (let i = 0; i < track.length; i++) {
    const a = track[i]
    const b = track[(i + 1) % track.length]
    const dx = b.x - a.x
    const dz = b.z - a.z
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1)
    const d = (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2
    if (d < bank) {
      bank = d
      depth = a.depth + (b.depth - a.depth) * t
    }
  }
  const offset = Math.sqrt(bank)
  const ridge = clamp((offset - 9) / 23, 0, 1)
  const crags = Math.sin(x * 0.16 + z * 0.07) * Math.cos(z * 0.098) + 0.45 * Math.cos(x * 0.35 - z * 0.23)
  depth -= ridge * (16 + depth * 0.15 + 12 * crags)
  depth += Math.sin(0.18 * x) * 1.15 + Math.sin(0.16 * z) + Math.cos(0.37 * x + 0.26 * z) * 0.47
  depth += random() * (0.56 + 2.8 * ridge)
  for (const [px, pz, height, width] of peaks) {
    const d = ((x - px) ** 2 + (z - pz) ** 2) / (width * width)
    if (d < 8) depth -= height * Math.exp(-d)
  }
  const edge = Math.min(x - bounds.minX, bounds.maxX - x, z - bounds.minZ, bounds.maxZ - z)
  return Math.max(-3, depth - Math.max(0, 16 - edge) * 10)
}

const peaks = [
  [-17, -4, 11, 6],
  [13, -19, 10, 6],
  [-22, -30, 17, 7],
  [9, -44, 13, 6]
]
for (let z = bounds.minZ; z <= bounds.maxZ; z += bounds.cell) {
  for (let x = bounds.minX; x <= bounds.maxX; x += bounds.cell) bed.push(sample(x, z))
}

export function floor(x, z) {
  const u = (x - bounds.minX) / bounds.cell
  const v = (z - bounds.minZ) / bounds.cell
  const i = Math.floor(u)
  const j = Math.floor(v)
  if (i < 0 || i >= columns - 1 || j < 0 || z >= bounds.maxZ) return -3
  const k = j * columns + i
  const a = u - i
  const b = v - j
  if (a + b < 1) return bed[k] * (1 - a - b) + bed[k + 1] * a + bed[k + columns] * b
  return bed[k + columns + 1] * (a + b - 1) + bed[k + 1] * (1 - b) + bed[k + columns] * (1 - a)
}

export const wrecks = [
  [-11, -22],
  [154, -355],
  [216, 130]
].map(([x, z]) => ({ x, z, y: floor(x, z) }))

export function obstruction(x, z) {
  let limit = floor(x, z)
  for (const ship of wrecks) {
    if (Math.abs(x - ship.x) < 3 && Math.abs(z - ship.z) < 9) limit = Math.min(limit, ship.y - 5)
  }
  return limit
}

// Leave room to turn the hull in place, even beside steep rock faces.
function clearance(x, z) {
  let limit = obstruction(x, z) - 1.6
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6
    limit = Math.min(limit, obstruction(x + 2.55 * Math.sin(angle), z + 2.55 * Math.cos(angle)) - 1)
  }
  return limit
}

export const salvage = []
export const buoys = [home]
for (const stop of track.slice(1)) {
  const { x, z } = stop
  if (stop.name) {
    stop.y = floor(x, z) - 9
    buoys.push(stop)
  } else {
    stop.y = floor(x, z) - 0.8
    stop.id = salvage.length
    stop.collected = campaign.secured.includes(stop.id)
    salvage.push(stop)
  }
}

export const sub = {
  x: 0,
  y: 12,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  heading: 0,
  turn: 0,
  pitch: 0,
  power: 100,
  light: true,
  cargo: [],
  tank: [],
  line: null,
  thrust: 0,
  time: 0,
  elapsed: 0,
  deepest: 12,
  pulse: null,
  docked: false,
  shake: 0,
  checkpoint: home,
  pickup: null,
  blocked: false,
  returnMode: false,
  quietUntil: 12,
  interference: 0,
  scattered: 0,
  noise: -Infinity,
  previousPing: -Infinity,
  event: null,
  reply: null,
  ending: null,
  hull: 3,
  clearings: {},
  hitAt: -Infinity,
  decoyReady: 0,
  decoy: null,
  whaleDistance: Infinity
}

if (campaign.dock >= 0) {
  const b = buoys[campaign.dock]
  const next = track[b === home ? 1 : (track.indexOf(b) + 1) % track.length]
  Object.assign(sub, {
    x: b.x + 3,
    y: b.y,
    z: b.z,
    docked: true,
    checkpoint: b,
    heading: Math.atan2(next.x - b.x, b.z - next.z)
  })
}

export function regionAt(point) {
  let i = 0,
    d = Infinity
  for (const [n, node] of track.entries()) {
    const gap = Math.hypot(node.x - point.x, node.z - point.z)
    if (gap < d) {
      i = n
      d = gap
    }
  }
  return i <= 4 ? 0 : i <= 8 || i === 13 ? 1 : 2
}
export function nearestDock() {
  return buoys
    .filter((b) => b.y <= depthLimit())
    .reduce((a, b) => (distance(a, sub) < distance(b, sub) ? a : b))
}
export function reserve() {
  return 7 + (distance(nearestDock(), sub) * 0.15) / (1 + 0.35 * campaign.levels.battery)
}

export function target() {
  if (sub.returnMode || sub.cargo.length >= slots('hold') || sub.power < reserve()) return nearestDock()
  for (const [i, relay] of relays.entries()) {
    const station = buoys[i + 1]
    const next = salvage.slice(i * 3, i * 3 + 3).find((item) => !item.collected)
    if (next) return next.y <= depthLimit() ? next : nearestDock()
    if (!campaign.active.includes(i)) return station.y <= depthLimit() ? station : nearestDock()
  }
  return salvage[9].collected ? home : salvage[9]
}
export function ping() {
  if (sub.pulse && sub.time - sub.pulse.start < 2.4) return false
  sub.previousPing = sub.pulse?.start ?? -Infinity
  sub.pulse = { x: sub.x, y: sub.y, z: sub.z, start: sub.time }
  sub.power = Math.max(0, sub.power - 0.65)
  return true
}
export function echo(point) {
  if (!sub.pulse || sub.interference > sub.time) return 0
  const d = distance(point, sub.pulse)
  const age = sub.time - sub.pulse.start - d / 35
  return d > range || age < 0 ? 0 : Math.max(0, 1 - age / (6 + 3 * campaign.levels.sonar))
}

export function nearby() {
  return salvage.find((item) => !item.collected && item.y <= depthLimit() && distance(item, sub) < 5)
}

function tow(notify, sound) {
  for (const item of sub.cargo) item.collected = false
  const { x, y, z } = sub.checkpoint
  Object.assign(sub, {
    x: x + 3,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    turn: 0,
    power: 100,
    hull: 3,
    decoyReady: 0,
    cargo: [],
    tank: [],
    line: null,
    pickup: null,
    pulse: null,
    docked: true,
    returnMode: false,
    thrust: 0,
    reply: null,
    intro: null
  })
  calm(sub)
  unload(sub, buoys.indexOf(sub.checkpoint))
  notify('Emergency tow · Fish escaped, salvage returned to the seabed')
  sound('bump')
}

export function step(dt, input, notify, sound) {
  sub.time += dt
  if (sub.ending) return
  {
    sub.elapsed += dt
    sub.deepest = Math.max(sub.deepest, sub.y)
  }
  sub.shake *= Math.exp(-6 * dt)
  if (sub.pulse && sub.time - sub.pulse.start > 9 + 3 * campaign.levels.sonar) sub.pulse = null
  const { throttle, rudder, ballast } = sub.line ? { throttle: 0, rudder: 0, ballast: 0 } : input
  sub.thrust = Math.min(1, Math.hypot(throttle, ballast, rudder * 0.4))
  const drag = 1 - Math.exp(-2.2 * dt)
  sub.turn += (rudder * 1.08 - sub.turn) * (1 - Math.exp(-5 * dt))
  sub.heading += sub.turn * dt
  const current = Math.sin(sub.time * 0.8 + sub.y * 0.15) * 0.17
  const speed = throttle * (throttle > 0 ? 2.95 : 2.2)
  sub.vx += (Math.sin(sub.heading) * speed + current - sub.vx) * drag
  sub.vz += (-Math.cos(sub.heading) * speed - sub.vz) * drag
  sub.vy += (ballast * 2.9 + 0.12 * Math.cos(sub.time * 1.2) - sub.vy) * drag
  sub.pitch += (-sub.vy * 0.095 - sub.pitch) * drag

  if (sub.line) sub.vx = sub.vy = sub.vz = 0
  let impact = 0
  sub.blocked = false
  for (const axis of ['x', 'z']) {
    const velocity = 'v' + axis
    const next = sub[axis] + sub[velocity] * dt
    const room = axis === 'x' ? clearance(next, sub.z) : clearance(sub.x, next)
    if (room < 3.5 || room < sub.y - 0.035) {
      if (Math.abs(throttle) > 0.25) sub.blocked = true
      impact = Math.max(impact, Math.abs(sub[velocity]))
      sub[velocity] = 0
    } else {
      sub[axis] = next
    }
  }
  const limit = Math.min(depthLimit(), clearance(sub.x, sub.z))
  const depth = sub.y + sub.vy * dt
  sub.y = clamp(depth, 3.5, limit)
  if (depth > limit) impact = Math.max(impact, sub.vy)
  if (depth !== sub.y) sub.vy = 0
  if (impact > 2.25 && sub.shake < 0.01) {
    sub.shake = 0.14
    sound('bump')
  }

  const dock = buoys.find((b) => b.y <= depthLimit() && distance(sub, b) < 5.5)
  if (dock) {
    sub.checkpoint = dock
    sub.power = Math.min(100, sub.power + dt * 40)
    if (!sub.docked) {
      sub.hull = 3
      sub.decoyReady = 0
      sub.docked = true
      sub.returnMode = false
      sub.line = null
      calm(sub)
      const haul = sub.cargo.length + sub.tank.length
      unload(sub, buoys.indexOf(dock))
      sound('dock')
      notify(dock.name + (haul ? ' · ' + haul + ' stored · Open cargo' : ' · Charging'))
    }
    return
  }
  sub.docked = false
  const prev = sub.power
  sub.power -=
    (dt * (0.027 + 0.265 * sub.thrust + (sub.light ? 0.057 : 0))) / (1 + 0.35 * campaign.levels.battery)
  if (prev > 25 && sub.power <= 25) notify('Low power · Recharge at an orange buoy')
  if (sub.power <= 0) return tow(notify, sound)
  const region = regionAt(sub)
  signals(sub, region, dt, notify, sound, () => tow(notify, sound), salvage)
  if (sub.power <= 0) return tow(notify, sound)
  advanceLine(sub, dt, notify, sound)
}
