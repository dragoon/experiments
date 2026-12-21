import { campaign, slots, record } from './campaign.js'
import { equipment } from './catalog.js'

// The drum and its pawl use turns clockwise from twelve o'clock.
function setPawl(a) {
  const i = a.target.id
  const offset = [0.57, 0.41, 0.66, 0.49, 0.61][(a.lifts + i) % 5]
  a.gate = (a.needle + offset) % 1
  a.speed = (0.34 + 0.028 * ((a.lifts + i) % 4)) * (1 + 0.08 * campaign.levels.winch)
  a.width = 0.079 - 0.004 * Math.floor(i / 3) + 0.014 * campaign.levels.winch
}
export function aligned(a) {
  const gap = Math.abs(a.needle - a.gate)
  return Math.min(gap, 1 - gap) <= a.width
}

export function cast(sub, fishTarget, item) {
  if (sub.line || sub.docked || sub.ending) return false
  if (fishTarget ? sub.tank.length >= slots('tank') : !item || sub.cargo.length >= slots('hold')) return false
  const fish = fishTarget?.species
  const target = fishTarget || item
  const { x, y, z } = target
  const a = (sub.line = {
    fish,
    target,
    anchor: { x, y, z },
    label: fish?.name || equipment[item.id],
    mode: fish ? 'wait' : 'index',
    age: 0,
    elapsed: 0,
    held: false,
    progress: 0,
    strain: 0,
    surging: false,
    windup: false,
    nextBeat: 0,
    miss: -1
  })
  if (fish) {
    a.bite = 1.1 + Math.random() * 0.95
  } else {
    Object.assign(a, { lifts: 0, steps: 4 + (item.id % 3 === 1 ? 1 : 0), needle: 0 })
    setPawl(a)
  }
  sub.vx = sub.vy = sub.vz = sub.turn = 0
  return true
}

export function drop(sub, message, notify) {
  const line = sub.line
  if (!line) return
  if (line.fish) line.target.rest = sub.time + 5
  sub.line = null
  notify(message)
}

export function press(sub, notify, sound) {
  const a = sub.line
  if (!a || a.held) return
  a.held = true
  if (a.mode === 'wait') {
    if (a.age < a.bite) {
      a.bite = a.age + 0.95
      a.miss = a.elapsed
      sound('click')
      return
    }
    a.mode = 'reel'
    a.progress = a.age - a.bite < 0.32 ? 0.11 : 0
    a.age = 0
    a.strain = 0.12
    sound('hook')
  } else if (a.mode === 'index' && a.elapsed - a.miss > 0.44) {
    if (aligned(a)) {
      a.mode = 'lift'
      a.age = 0
      a.needle = a.gate
      a.lifts++
      sound('ratchet')
    } else {
      sound('bump')
      sub.noise = sub.time
      sub.shake = 0.16
      a.miss = a.elapsed
    }
  }
}

function drum(a, dt, sound) {
  if (a.mode === 'lift') {
    const t = Math.min(1, (a.age * (1 + 0.15 * campaign.levels.winch)) / 0.46)
    a.progress = (a.lifts - 1 + t * t * (3 - 2 * t)) / a.steps
    if (t === 1 && a.lifts < a.steps) {
      a.age = 0
      a.mode = 'index'
      setPawl(a)
    }
    return
  }
  if (a.elapsed < 0.36) return
  const last = Math.floor(a.needle * 12)
  // A missed stroke kicks the handle back. Give it time to engage again.
  a.needle = (1 + a.needle + dt * a.speed * (a.elapsed - a.miss < 0.19 ? -1.3 : 1)) % 1
  if (Math.floor(a.needle * 12) !== last) sound('pawl')
}

function fight(a, dt, sound) {
  const { strength, id } = a.fish
  const phase = (a.age + 0.07 * (id % 5)) % (2.8 + (id % 4) * 0.26)
  a.windup = phase > 1.24 && phase <= 1.65
  const pulling = phase > 1.65 && phase < 2.24 + strength * 0.65
  if (pulling && !a.surging) sound('run')
  a.surging = pulling
  const force = pulling ? 0.82 + strength * 0.42 : 0.08 + strength * 0.045
  a.strain = Math.max(0, a.strain + dt * (a.held ? force / (1 + 0.2 * campaign.levels.rod) : -0.96))
  a.progress = Math.max(0, a.progress + dt * (a.held ? (pulling ? 0.02 : 0.235 - 0.07 * strength) : -0.012))
  if (a.held && a.age > a.nextBeat) {
    a.nextBeat = a.age + (pulling ? 0.08 : 0.17)
    sound('tick')
  }
}

export function advanceLine(sub, dt, notify, sound) {
  const a = sub.line
  if (!a) return
  a.age += dt
  a.elapsed += dt
  if (a.mode === 'wait') {
    if (a.age >= a.bite && !a.bit) {
      sound('bite')
      a.bit = true
    }
    if (a.age > a.bite + 1.65) drop(sub, 'Missed the bite', notify)
    return
  }
  if (a.fish) {
    fight(a, dt, sound)
    if (a.strain >= 1 || a.age > 20) {
      sound('snap')
      return drop(sub, a.strain >= 1 ? 'Line snapped' : 'The fish slipped free', notify)
    }
  } else drum(a, dt, sound)
  if (a.progress < 1) return
  if (a.fish) {
    const id = a.fish.id
    sub.tank.push(id)
    a.target.rest = sub.time + (a.fish.clue ? 90 : 24)
    const first = !campaign.journal.includes(id)
    record('journal', id)
    notify(
      a.label + ' landed' + (first ? ' · New journal entry' : '') + (a.fish.clue ? ' · Signal decoded' : '')
    )
  } else {
    a.target.collected = true
    sub.cargo.push(a.target)
    sub.pickup = { item: a.target, start: sub.time }
    notify(a.label + ' secured aboard · Unload at a buoy')
  }
  sound(a.fish ? 'dock' : 'recover')
  sub.line = null
}
