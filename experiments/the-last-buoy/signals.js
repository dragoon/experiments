import { campaign, record } from './campaign.js'
import { drop } from './line.js'

// The log is written after a sighting. At sea, the creatures give their own cues.
export const events = [
  [
    'The False School',
    'Every silver body turned as one when the screw started. A single ping broke the shape apart.'
  ],
  ['The Passenger', 'First the sand went black. Then something crossed between the hull and the surface.'],
  ['The Listener', 'Two pings, then a third from the wreck. It went straight to the place I had been.'],
  ['The Lanterns', 'Five moorings drifting against the current. Only one bearing on the chart.'],
  ['The Collector', 'A second rhythm in the reel. When the cable hung slack its fingers opened.'],
  ['The Veil', 'The brightest knots gathered in the beam. In darkness I could almost see through it.'],
  [
    'The Sleeper',
    'We floated over the black box in silence. One turn of the propeller and the stones opened their eyes.'
  ],
  [
    'The Answer',
    'Our own signal came back slower and deeper. We killed the lights and drifted until the singing stopped.'
  ]
]

const cues = ['shoal', 'wing', 'listen', 'chimes', 'grip', 'silk', 'stone', 'abyss']
const range = (a, b) => a + Math.random() * (b - a)
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const quiet = (sub, e) => sub.time - (sub.pulse?.start ?? -Infinity) > 2 && sub.thrust < 0.15 && !e.working
const durations = [
  [9, 15],
  [6, 9],
  [11, 18],
  [14, 24],
  [5, 8],
  [9, 16],
  [12, 21],
  [13, 23]
]
const guards = [
  [2, 0],
  [4, 2],
  [8, 6]
]

export function startEvent(sub, id, sound, site = null) {
  const side = Math.random() < 0.5 ? -1 : 1
  const d = id === 7 ? 21 : id === 4 ? 7 : range(12, 18)
  const angle = sub.heading + side * range(0.12, 0.54)
  const e = {
    id,
    site,
    side,
    start: sub.time,
    age: 0,
    heading: sub.heading,
    phase: 'watch',
    x: site ? site.x + side * 5 : sub.x + d * Math.sin(angle),
    y: site ? site.y - (id === 6 ? 0 : 3) : sub.y,
    z: site ? site.z + 3 : sub.z - d * Math.cos(angle),
    duration: range(...durations[id]),
    phaseAt: 0,
    quiet: 0,
    charge: 0,
    offset: range(0, 6.28),
    nextCall: range(2.2, 3.8),
    resolved: false,
    wind: range(1.55, 2.35),
    passAt: range(3.4, 4.8)
  }
  e.origin = { x: e.x, y: e.y, z: e.z }
  sub.event = e
  record('sightings', id)
  sound(cues[id], side * 0.56)
  return e
}

export function calm(sub) {
  sub.event = null
  sub.interference = 0
  sub.quietUntil = sub.time + 18
  sub.noise = -Infinity
  sub.decoy = null
}
export function answer(sub, region, sound) {
  sub.reply = { start: sub.time, region }
  sub.quietUntil = sub.time + range(3, 7)
  sub.intro = region
  sound('reply')
}

export function launchDecoy(sub, sound) {
  if (sub.docked || sub.time < sub.decoyReady || sub.ending) return false
  const angle = sub.heading + (sub.event?.side ?? 1) * 1.36
  sub.decoy = {
    x: sub.x + Math.sin(angle) * 17,
    y: Math.max(2, sub.y - 3),
    z: sub.z - Math.cos(angle) * 17,
    start: sub.time
  }
  sub.decoyReady = sub.time + 32
  sound('lure')
  return true
}

function selectEncounter(sub, region, sound, finds) {
  const t = sub.time
  // A patrol belongs to its instrument. Ordinary ambient events cannot suppress it.
  for (const [index, id] of guards) {
    const site = finds[index]
    if (!site || site.collected || gap(sub, site) > 31 || t < (sub.clearings?.[index] ?? 0)) continue
    if (sub.event?.site || sub.event?.phase === 'strike') return
    startEvent(sub, id, sound, site)
    return
  }
  if (sub.event || t < sub.quietUntil) return
  let id
  if (sub.intro != null && !sub.line) {
    id = [0, 3, 7][sub.intro]
    sub.intro = null
  } else if (region === 1 && sub.y > 28 && sub.line && (t - sub.noise < 3 || sub.line.elapsed > 2.2)) id = 4
  else if (sub.line) return
  else if (region === 1 && sub.y > 28 && t - (sub.pulse?.start ?? -10) < 1 && t - sub.previousPing < 10)
    id = 2
  else if (region === 0 && sub.y > 6 && (sub.elapsed > 10 || campaign.active.includes(0))) {
    id = !campaign.sightings.includes(1) || Math.random() < 0.58 ? 1 : 0
  } else if (region === 1 && sub.y > 28) id = 3
  else if (region === 2 && sub.y > 57) {
    id = campaign.active.includes(2) && sub.y > 96 && Math.random() < 0.35 ? 7 : Math.random() < 0.66 ? 5 : 6
  }
  if (id === undefined) return
  if (id === sub.lastEvent && t - sub.quietUntil < sub.repeatDelay) return
  startEvent(sub, id, sound)
}

function phase(e, name) {
  e.phase = name
  e.phaseAt = e.age
}
function approach(e, goal, speed, dt) {
  const scale = Math.min(1, (speed * dt) / Math.max(0.001, gap(e, goal)))
  e.x += (goal.x - e.x) * scale
  e.y += (goal.y - e.y) * scale
  e.z += (goal.z - e.z) * scale
}
function retreat(e) {
  e.resolved = true
  phase(e, 'leave')
  e.duration = e.age + range(2.5, 4.8)
}
function impact(sub, e, notify, sound, tow) {
  const loss = e.id === 7 ? 2 : 1
  sub.hull = Math.max(0, sub.hull - loss)
  sub.shake = 0.65
  sub.hitAt = sub.time
  sound('crunch')
  if (sub.line) drop(sub, '', notify)
  if (!sub.hull) return tow()
  notify('Hull cracked · ' + sub.hull + ' / 3')
}

function hunter(sub, e, dt, sound, notify, tow) {
  const school = e.id === 0
  const beacon = sub.decoy
  const heard = sub.pulse && sub.time - sub.pulse.start < 3
  const near = e.site ? gap(e.site, sub) : gap(e, sub)
  if (beacon || (school && heard)) {
    e.bait = beacon
    sound(school ? 'scatter' : 'listen')
    retreat(e)
    return
  }
  if (e.phase === 'watch') {
    if (e.site) {
      const angle = e.age * (school ? 0.48 : 0.31) + e.offset
      approach(
        e,
        {
          x: e.site.x + 8 * Math.cos(angle),
          y: e.site.y - 3 + Math.sin(angle),
          z: e.site.z + 7 * Math.sin(angle)
        },
        4,
        dt
      )
    }
    const noise = school ? sub.thrust > 0.34 || e.working : !quiet(sub, e)
    e.charge = Math.max(0, e.charge + dt * (near < (school ? 18 : 23) && noise ? 1 : -0.6))
    if (e.charge > (school ? 0.7 : 1.05) || (!school && heard)) {
      const source = !school && heard ? sub.pulse : sub
      e.aim = { x: source.x, y: source.y, z: source.z }
      phase(e, 'wind')
      if (!school) sub.scattered = sub.time + 6
      sound(school ? 'swarm' : 'locate')
    }
  } else if (e.phase === 'wind') {
    if (!school && sub.thrust < 0.15 && !e.working && sub.time - (sub.pulse?.start ?? -10) > 0.54)
      e.quiet += dt
    else e.quiet = 0
    if (e.quiet > 0.86) return retreat(e)
    if (e.age - e.phaseAt > e.wind) {
      phase(e, 'strike')
      sound('rush', e.side * 0.6)
    }
  } else if (e.phase === 'strike') {
    approach(e, e.aim, school ? 9 : 11, dt)
    if (gap(e, sub) < 3.8) {
      if (!school) sub.power = Math.max(0, sub.power - 8)
      retreat(e)
      impact(sub, e, notify, sound, tow)
    } else if (gap(e, e.aim) < 0.3 || e.age - e.phaseAt > 4) retreat(e)
  }
}

export function signals(sub, region, dt, notify, sound, tow, finds = []) {
  const t = sub.time
  if (sub.reply && t - sub.reply.start > 7) sub.reply = null
  if (sub.decoy && t - sub.decoy.start > 12) sub.decoy = null
  selectEncounter(sub, region, sound, finds)
  const e = sub.event
  if (!e) return
  e.age = t - e.start
  e.working = !!sub.line?.held || sub.line?.mode === 'lift' || t - sub.noise < 1
  const anchor = e.site || e.origin
  const dist = gap(sub, anchor)
  if (e.site && !e.resolved && e.site.collected) retreat(e)
  if ((e.site && dist > 45) || ((!e.site || e.resolved) && e.age >= e.duration && e.phase !== 'strike')) {
    if (e.site && e.resolved) sub.clearings[e.site.id] = t + range(19, 29)
    sub.repeatDelay = range(8, 15)
    sub.lastEvent = e.id
    sub.event = null
    sub.quietUntil = t + range(16, 41)
    return
  }
  if (e.resolved) {
    if (e.bait && e.id !== 6) approach(e, e.bait, 6, dt)
    else if (e.id !== 6) {
      e.x += Math.cos(e.heading) * dt * e.side * 3
      e.z += Math.sin(e.heading) * dt * e.side * 3
    }
    return
  }
  if (e.age > e.nextCall && e.id !== 1) {
    e.callAt = e.age
    sound(cues[e.id], Math.sin(Math.atan2(e.x - sub.x, sub.z - e.z) - sub.heading) * 0.8)
    e.nextCall = e.age + range(3.5, 7)
  }
  if (e.id === 0 || e.id === 2) return hunter(sub, e, dt, sound, notify, tow)
  if (e.id === 1) {
    if (e.age > e.passAt - 0.9 && !e.crossed) {
      e.crossed = true
      sub.scattered = t + 6
      sound('pass', e.side * 0.7)
    }
    return
  }
  if (e.id === 3) {
    e.x = e.origin.x + Math.cos(e.heading) * Math.sin(e.age * 0.54) * 4
    e.z = e.origin.z + Math.sin(e.heading) * Math.sin(e.age * 0.54) * 4
    if (sub.decoy) {
      e.bait = sub.decoy
      return retreat(e)
    }
    if (gap(e, sub) < 6) {
      sub.interference = t + 6
      sub.power = Math.max(0, sub.power - 5)
      sound('snare')
      retreat(e)
    }
    return
  }
  if (e.id === 4) {
    if (sub.decoy) {
      e.bait = sub.decoy
      return retreat(e)
    }
    if (!e.working) e.quiet += dt
    else e.quiet = 0
    if (e.quiet > 1.35) return retreat(e)
    if (e.age > 2.3) {
      if (sub.line) drop(sub, 'The cable tore free', notify)
      else if (sub.tank.length) {
        sub.tank.pop()
        notify('A catch went missing')
      }
      sound('snap')
      retreat(e)
    }
    return
  }
  if (e.id === 5) {
    if (!sub.light) e.quiet += dt
    else {
      e.quiet = 0
      approach(e, sub, 2.6, dt)
    }
    if (e.quiet > 1.2) return retreat(e)
    if (gap(e, sub) < 5 || e.age > 6.2) {
      sub.interference = t + range(5, 9)
      sound('snare')
      retreat(e)
    }
    return
  }
  if (e.id === 6) {
    if (sub.decoy) {
      e.bait = sub.decoy
      sound('stone')
      return retreat(e)
    }
    const vibrating = (sub.thrust > 0.28 || e.working) && dist < 18
    e.charge = Math.max(0, e.charge + dt * (vibrating ? 0.72 : -0.46))
    if (e.phase === 'watch' && e.charge > 1) {
      sound('grind')
      phase(e, 'wind')
    }
    if (e.phase === 'wind') {
      if (vibrating) e.quiet = 0
      else e.quiet += dt
      if (e.quiet > 0.97 || dist > 20) return retreat(e)
      if (e.age - e.phaseAt > e.wind + 0.7) {
        sub.scattered = t + 6
        sub.shake = 0.4
        sound('quake')
        retreat(e)
        if (dist < 16 && sub.y > anchor.y - 8) impact(sub, e, notify, sound, tow)
      }
    }
    return
  }
  // Answer the transmitted pulse once, when its wave reaches the animal.
  // This is an acoustic reply only. It must not trigger a second sonar scan.
  const pulse = sub.pulse
  if (
    pulse &&
    pulse.start >= e.start &&
    pulse.start !== e.heardAt &&
    (t - pulse.start) * 35 >= gap(e, pulse)
  ) {
    e.heardAt = pulse.start
    e.echoAt = e.age
    sound('returnPing', e.side * 0.48)
  }
  // The last transmission follows the sub until it loses the light and noise.
  if (!sub.light && quiet(sub, e)) e.quiet += dt
  else e.quiet = 0
  if (e.quiet > 1.5 || dist > 36) return retreat(e)
  if (e.age > 2) approach(e, sub, 1.4, dt)
  if (e.age > 5 && e.phase === 'watch') {
    phase(e, 'wind')
    sound('choir')
  }
  if (e.phase === 'wind' && e.age - e.phaseAt > e.wind + 1.9) {
    retreat(e)
    impact(sub, e, notify, sound, tow)
  }
}
