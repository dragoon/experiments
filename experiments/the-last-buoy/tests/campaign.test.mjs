import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  campaign as c,
  fresh,
  slots,
  total,
  purchase,
  sell,
  readSave,
  activate,
  depthLimit,
  restored,
  unload
} from '../campaign.js'
import { fish } from '../catalog.js'
import { sub, salvage, buoys, step, nearby, target, distance, home, ping } from '../ocean.js'
import { cast, press, drop, aligned } from '../line.js'
import { events, startEvent, signals, answer, launchDecoy } from '../signals.js'

const idle = { throttle: 0, rudder: 0, ballast: 0 }
const noop = () => {}
const dt = 1 / 40
const tick = (input = idle) => step(dt, input, noop, noop)
const initial = structuredClone(sub)
function reset() {
  Object.assign(c, fresh())
  Object.assign(sub, structuredClone(initial), { checkpoint: home })
  for (const item of salvage) item.collected = false
}
function pull() {
  const a = sub.line
  if (!a) return
  if (sub.event?.id === 7) sub.light = false
  if (sub.event?.id === 4 && !sub.event.resolved) {
    a.held = false
    return
  }
  const hold =
    a.mode === 'wait'
      ? a.age >= a.bite
      : a.mode === 'index'
        ? aligned(a)
        : a.mode === 'reel' && !a.surging && a.strain < 0.55
  if (hold && !a.held) press(sub, noop, noop)
  if (!hold) a.held = false
}
function land() {
  let elapsed = 0
  while (sub.line && elapsed < 20) {
    pull()
    tick()
    elapsed += dt
  }
  assert.ok(elapsed >= 5 && elapsed <= 15, 'Duration ' + elapsed)
}
test('all 30 catches take 5–15 s and capacity is independent', () => {
  reset()
  assert.deepEqual(
    fish.map((f) => f.id),
    Array.from({ length: 30 }, (_, i) => i)
  )
  for (const species of fish) {
    sub.tank.length = 0
    assert.ok(cast(sub, { species }))
    land()
    assert.deepEqual(sub.tank, [species.id])
  }
  assert.equal(c.journal.length, 30)
  sub.tank = Array(slots('tank')).fill(0)
  assert.equal(cast(sub, { species: fish[0] }), false)
  assert.ok(cast(sub, null, salvage[0]))
  drop(sub, '', noop)
  assert.equal(salvage[0].collected, false)
  sub.cargo = salvage.slice(0, 3)
  assert.equal(cast(sub, null, salvage[3]), false)
  sub.tank = []
  assert.ok(cast(sub, { species: fish[5] }))
})
test('a tow preserves discoveries, returns finds and never doubles a sale', () => {
  reset()
  sub.tank = [1, 1]
  unload(sub, 0)
  assert.equal(total(), 28)
  assert.ok(cast(sub, { species: fish[24] }))
  land()
  assert.ok(cast(sub, null, salvage[0]))
  land()
  sub.power = 0.00001
  tick()
  assert.ok(sub.docked)
  assert.equal(sub.power, 100)
  assert.deepEqual(c.stock, [1, 1])
  assert.deepEqual(c.journal, [24])
  assert.deepEqual(sub.tank, [])
  assert.equal(salvage[0].collected, false)
  assert.equal(sell(), 28)
  assert.equal(sell(), 0)
  assert.ok(purchase('tank'))
  assert.equal(slots('tank'), 12)
  assert.ok(!purchase('hull'))
  assert.deepEqual(readSave({ getItem: () => JSON.stringify(c) }), c)
  assert.throws(() => readSave({ getItem: () => '{"active":2}' }))
})
test('every upgrade has a finite cost and cannot overdraw or exceed its last tier', () => {
  reset()
  c.credits = 3000
  for (const key in c.levels) {
    assert.ok(purchase(key))
    assert.ok(purchase(key))
    assert.ok(!purchase(key))
  }
  assert.equal(depthLimit(), 130)
  assert.equal(slots('hold'), 7)
})
test('eight different calls, variable encounter lifetimes and at most one hit', () => {
  const calls = new Set()
  for (const [id] of events.entries()) {
    reset()
    sub.thrust = 1
    if (id === 4) {
      cast(sub, null, salvage[0])
      sub.line.held = true
    }
    const e = startEvent(sub, id, (name) => calls.add(name))
    if (id === 3 || id === 5 || id === 6) {
      Object.assign(e, { x: sub.x, y: sub.y, z: sub.z - 3 })
      Object.assign(e.origin, { x: e.x, y: e.y, z: e.z })
    }
    let blocked = false
    for (let i = 0; i < 1100 && sub.event; i++) {
      sub.time += dt
      signals(sub, 2, dt, noop, noop, () => assert.fail('full hull should survive'))
      if (sub.interference > sub.time) blocked = true
    }
    assert.equal(sub.event, null)
    assert.equal(sub.hull, [2, 3, 2, 3, 3, 3, 2, 1][id], events[id][0])
    assert.equal(blocked, id === 3 || id === 5)
    if (id === 2) assert.equal(sub.power, 92)
    if (id === 4) assert.equal(sub.line, null)
  }
  assert.equal(calls.size, 8)
})

test('patrol sites can be cleared with a lure, which has a cooldown', () => {
  for (const [at, id] of [
    [2, 0],
    [4, 2],
    [8, 6]
  ]) {
    reset()
    c.levels.hull = 2
    const p = salvage[at]
    Object.assign(sub, { x: p.x, y: p.y - 2.5, z: p.z + 2 })
    tick()
    assert.equal(sub.event.id, id)
    assert.equal(sub.event.site, p)
    assert.ok(launchDecoy(sub, noop))
    assert.ok(!launchDecoy(sub, noop))
    tick()
    assert.ok(sub.event.resolved)
    for (let i = 0; i < 210; i++) tick()
    assert.ok(sub.clearings[at] > sub.time)
    assert.ok(cast(sub, null, p))
    land()
    assert.equal(sub.hull, 3)
  }
})

test('a ping disperses the school, but the listener attacks the last noise location', () => {
  reset()
  startEvent(sub, 0, noop)
  ping()
  tick()
  assert.ok(sub.event.resolved)
  const e = startEvent(sub, 2, noop)
  tick()
  assert.equal(e.phase, 'wind')
  assert.ok(sub.scattered > sub.time)
  assert.deepEqual(e.aim, { x: sub.pulse.x, y: sub.pulse.y, z: sub.pulse.z })
  sub.x += 12
  for (let i = 0; i < 230; i++) tick({ ...idle, rudder: 1 })
  assert.equal(sub.hull, 3)
  assert.equal(e.resolved, true)
})

test('the Answer echoes each sonar wave once without emitting another scan', () => {
  reset()
  const e = startEvent(sub, 7, noop)
  const replies = []
  function advance(seconds) {
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      sub.time += dt
      signals(
        sub,
        2,
        dt,
        noop,
        (name) => {
          if (name === 'returnPing') replies.push(e.age)
        },
        noop
      )
    }
  }
  ping()
  const pulse = sub.pulse
  advance(0.5)
  assert.equal(replies.length, 0)
  advance(2)
  assert.deepEqual(replies, [e.echoAt])
  assert.equal(sub.pulse, pulse)
  assert.ok(ping())
  advance(1)
  assert.equal(replies.length, 2)
  assert.equal(e.echoAt, replies[1])
  sub.light = false
  advance(3)
  assert.equal(e.resolved, true)
  assert.equal(sub.hull, 3)
})

test('the Lanterns chime together and break formation for a decoy', () => {
  reset()
  const e = startEvent(sub, 3, noop)
  sub.time = e.start + e.nextCall + dt
  const calls = []
  signals(sub, 1, dt, noop, (name) => calls.push(name), noop)
  assert.deepEqual(calls, ['chimes'])
  assert.equal(e.callAt, e.age)
  assert.ok(launchDecoy(sub, noop))
  signals(sub, 1, dt, noop, noop, noop)
  assert.equal(e.bait, sub.decoy)
  assert.equal(e.phase, 'leave')
})

test('the third breach triggers one tow, while docking repairs a damaged hull', () => {
  reset()
  sub.hull = 1
  sub.tank = [0]
  const e = startEvent(sub, 7, noop)
  e.phase = 'wind'
  e.start = sub.time - 6
  tick()
  assert.equal(sub.docked, true)
  assert.equal(sub.hull, 3)
  assert.deepEqual(sub.tank, [])
  assert.equal(sub.event, null)
  sub.docked = false
  sub.hull = 2
  tick()
  assert.equal(sub.hull, 3)
})

// Fly the real route with the normal physics and guidance. Only the pilot inputs are simulated.
function travel(goal) {
  let seconds = 0
  while (distance(sub, goal) > (goal.name ? 4.2 : 3.8)) {
    const heading = Math.atan2(goal.x - sub.x, sub.z - goal.z) - sub.heading
    const turn = Math.atan2(Math.sin(heading), Math.cos(heading))
    const d = Math.hypot(goal.x - sub.x, goal.z - sub.z)
    const depth = goal.y - (goal.name ? 0 : 2.1)
    const e = sub.event
    if (e?.site && !e.resolved && distance(sub, e.site) < 22) launchDecoy(sub, noop)
    if (e?.id === 0 && !e.resolved) ping()
    const stop =
      (e?.id === 7 || (e?.id === 6 && e.phase === 'wind') || (e?.id === 2 && !e.site)) && !e.resolved
    if (sub.event?.id === 5 || stop) sub.light = false
    tick(
      stop
        ? idle
        : {
            rudder: Math.max(-1, Math.min(1, turn * 2.8)),
            throttle: Math.abs(turn) < 0.55 ? Math.min(1, d / 4) : 0,
            ballast: sub.blocked ? -1 : Math.max(-1, Math.min(1, (depth - sub.y) * 0.55))
          }
    )
    seconds += dt
    if (seconds > 110)
      assert.fail(
        'Failed to reach ' +
          JSON.stringify(goal) +
          ' from ' +
          JSON.stringify([sub.x, sub.y, sub.z, sub.power])
      )
  }
}
test('ten finds, three activated relays, final return under normal power and collision rules', () => {
  reset()
  assert.equal(activate(1), false)
  for (let i = 0; i < 10; i++) {
    assert.equal(target(), salvage[i])
    travel(target())
    assert.equal(nearby(), salvage[i])
    assert.ok(cast(sub, null, nearby()))
    land()
    assert.ok(salvage[i].collected)
    if (i % 3 !== 2 && i !== 9) continue
    const dock = i === 9 ? 0 : (i + 1) / 3
    assert.equal(target(), buoys[dock])
    travel(buoys[dock])
    assert.equal(c.dock, dock)
    for (let t = 0; t < 120; t++) tick()
    if (dock === 2) {
      // Earn the difference for the deep hull with renewable fish.
      travel(salvage[5])
      for (let n = 0; n < 4; n++) {
        assert.ok(cast(sub, { species: fish[8] }))
        land()
      }
      travel(buoys[dock])
    }
    sell()
    if (dock) {
      assert.ok(activate(dock))
      assert.ok(!activate(dock))
      answer(sub, dock - 1, noop)
      if (dock < 3) assert.ok(purchase('hull'))
    }
    assert.equal(restored(), i === 9)
  }
  assert.equal(target(), home)
  assert.equal(c.secured.length, 10)
})

test('sonar exposes terrain longer after upgrading and never changes station evidence', () => {
  reset()
  assert.ok(ping())
  assert.ok(!ping())
  c.credits = 180
  purchase('sonar')
  purchase('sonar')
  for (let n = 0; n < 10 / dt; n++) tick()
  assert.ok(sub.pulse)
  assert.deepEqual(c.active, [])
})

test('overspending on storage still leaves a path from starter fish to both hulls', () => {
  reset()
  sub.tank = [1, 1]
  unload(sub, 0)
  sell()
  purchase('tank')
  assert.equal(c.credits, 0)
  for (const depth of [70, 130]) {
    while (!purchase('hull')) {
      assert.ok(c.credits < 180)
      for (let n = 0; n < 4; n++) {
        assert.ok(cast(sub, { species: fish[1] }))
        land()
      }
      unload(sub, 0)
      sell()
    }
    assert.equal(depthLimit(), depth)
  }
})

test('a hull limit blocks pickups and docking even inside the interaction radius', () => {
  reset()
  const item = salvage[4]
  const realDepth = item.y
  item.y = 41
  Object.assign(sub, { x: item.x, z: item.z, y: 39 })
  assert.equal(nearby(), undefined)
  item.y = realDepth
  const dock = buoys[2]
  Object.assign(sub, { x: dock.x, z: dock.z, y: dock.y })
  tick()
  assert.ok(!sub.docked)
  assert.equal(sub.y, 40)
})

test('the return beacon collected out of order cannot end the campaign', () => {
  reset()
  sub.cargo = [salvage[9]]
  unload(sub, 0)
  sell()
  assert.equal(restored(), false)
  assert.equal(target(), salvage[0])
})

test('interruption on the last pull prevents a duplicate landing or penalty', () => {
  reset()
  assert.ok(cast(sub, null, salvage[0]))
  Object.assign(sub.line, { held: true, progress: 0.999, mode: 'lift', age: 0.45, lifts: 4 })
  startEvent(sub, 4, noop)
  sub.event.start = -2.31
  tick()
  assert.equal(sub.line, null)
  assert.equal(sub.cargo.length, 0)
  assert.equal(salvage[0].collected, false)
  sub.tank = [1]
  tick()
  assert.deepEqual(sub.tank, [1])
})

test('one stroke per press, even across twelve o’clock, with a noisy kick on a miss', () => {
  reset()
  const item = salvage[0]
  cast(sub, null, item)
  const a = sub.line
  press(sub, noop, noop)
  assert.equal(sub.noise, sub.time)
  assert.equal(a.lifts, 0)
  for (let i = 0; i < 40; i++) tick()
  a.held = false
  Object.assign(a, { gate: 0.98, needle: 0.02 })
  assert.ok(aligned(a))
  press(sub, noop, noop)
  assert.equal(a.lifts, 1)
  assert.equal(a.progress, 0)
  for (let i = 0; i < 240; i++) {
    press(sub, noop, noop)
    tick()
  }
  assert.equal(a.progress, 1 / a.steps)
  assert.equal(a.lifts, 1)
  drop(sub, '', noop)
  assert.equal(item.collected, false)
  assert.equal(sub.cargo.length, 0)
})

test('upgrading the drum widens its window and all ten finds can still be landed', () => {
  reset()
  cast(sub, null, salvage[0])
  const standard = sub.line.width
  drop(sub, '', noop)
  c.levels.winch = 2
  for (const item of salvage) {
    sub.cargo.length = 0
    cast(sub, null, item)
    assert.ok(sub.line.width > standard - 0.004 * Math.floor(item.id / 3))
    let elapsed = 0
    while (sub.line && elapsed < 15) {
      pull()
      tick()
      elapsed += dt
    }
    assert.deepEqual(sub.cargo, [item])
  }
})

test('fish telegraph their run, and holding through it can snap the line', () => {
  reset()
  sub.tank = [3]
  cast(sub, { species: fish[1] })
  while (!sub.line.bit) tick()
  press(sub, noop, noop)
  assert.ok(sub.line.progress > 0)
  let warned = false
  for (let i = 0; i < 240 && sub.line; i++) {
    if (sub.line.windup) warned = true
    if (sub.line.surging) assert.ok(warned)
    tick()
  }
  assert.equal(warned, true)
  assert.equal(sub.line, null)
  assert.deepEqual(sub.tank, [3])
  assert.deepEqual(c.journal, [])
})
