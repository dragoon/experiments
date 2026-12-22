import * as THREE from 'three'
import { floor, obstruction, randomStream, sub, track } from './ocean.js'
import { whale, animateWhale } from './whale.js'
import { jellyfish } from './jellyfish.js'
import { animateManta, manta } from './manta.js'

const tau = Math.PI * 2
const rand = randomStream(965)

// Plan a continuous path above the relief so a fin approaching a ridge
// starts to climb before the animal reaches it.
function glidePath(x, y, z, i, heading) {
  const points = []
  const large = heading !== undefined
  const r = large ? 29 : 10 + i * 2
  const c = Math.cos(heading ?? 0),
    s = Math.sin(heading ?? 0)
  for (let j = 0; j < 96; j++) {
    const angle = (j * tau) / 96
    // Broad ends leave the whale enough room to swing its tail in a turn.
    const stretch = large ? Math.tanh(2.1 * Math.sin(angle)) : 0
    const forward = r * Math.sin(angle) + 54 * stretch,
      across = r * Math.cos(angle) - (large ? 23 : 0)
    const px = x + forward * c - across * s
    const pz = z + forward * s + across * c
    let depth = y + 1.36 * Math.sin(2 * angle + i)
    const length = large ? r + 113.4 * (1 - stretch * stretch) : r
    const yaw = (heading ?? 0) + Math.atan2(-r * Math.sin(angle), length * Math.cos(angle))
    for (const span of large ? [-6, 0, 6] : [-3, 0, 3]) {
      for (const reach of large ? [-11, 0, 11] : [0]) {
        const limit = obstruction(
          px - span * Math.sin(yaw) + reach * Math.cos(yaw),
          pz + span * Math.cos(yaw) + reach * Math.sin(yaw)
        )
        depth = Math.min(depth, limit - (large ? 7 : 3))
      }
    }
    points.push(new THREE.Vector3(px, -Math.max(large ? 6 : 3.1, depth), pz))
  }
  const heights = points.map((p) => p.y)
  points.forEach((p, j) => {
    for (let k = -20; k <= 20; k++) {
      p.y = Math.max(p.y, heights[(j + k + points.length) % points.length] - (large ? 0.028 : 0.15) * k * k)
    }
  })
  return new THREE.CatmullRomCurve3(points, true)
}

export function marineLife(scene, clock) {
  const ray = manta()
  const giant = whale()
  const jelly = jellyfish(clock)
  const visitors = []
  const swarm = []
  for (const [leg, count] of [
    [1, 2],
    [3, 3],
    [5, 2],
    [6, 1],
    [9, 1],
    [13, 2]
  ]) {
    const a = track[leg]
    const b = track[(leg + 1) % track.length]
    const large = leg === 6 || leg === 9
    for (let i = 0; i < count; i++) {
      const animal = (large ? giant : ray).clone()
      const t = leg === 1 ? 0.06 : 0.48
      const x = a.x + (b.x - a.x) * t
      const z = a.z + (b.z - a.z) * t
      const y = a.depth + (b.depth - a.depth) * t - (large ? 16 : 9) - i * 1.5
      animal.scale.setScalar(large ? 1.14 : 1 - i * 0.16)
      const heading = large ? Math.atan2(b.z - a.z, b.x - a.x) : undefined
      const path = glidePath(x, y, z, i, heading)
      const stroke = large ? animateWhale(animal) : animateManta(animal, leg * 1.23 + i * 2.38)
      visitors.push({ offset: 0, animal, x, y, z, i, path, stroke, large })
      scene.add(animal)
    }
  }
  for (const leg of [3, 5, 6, 7, 8, 9, 10, 11, 12]) {
    const a = track[leg]
    const b = track[leg + 1]
    for (let i = 0; i < (leg < 6 ? 9 : 29); i++) {
      const t = rand()
      const x = a.x + (b.x - a.x) * t + rand() * 34 - 17
      const z = a.z + (b.z - a.z) * t + rand() * 34 - 17
      const y = floor(x, z) - 5 - rand() * 15
      if (y < 15) continue
      const animal = jelly.clone()
      animal.position.set(x, -y, z)
      const halo = animal.children[0]
      halo.material = halo.material.clone()
      halo.material.onBeforeCompile = jelly.children[0].material.onBeforeCompile
      animal.scale.setScalar(0.38 + rand() * 0.84)
      halo.material.color.set(Math.sin(animal.scale.x * 31) > 0 ? 0xb46dff : 0x52faff)
      scene.add(animal)
      swarm.push({ animal, x, y, z, size: animal.scale.x, lift: 0 })
    }
  }
  const tangent = new THREE.Vector3()
  const ahead = new THREE.Vector3()
  const behind = new THREE.Vector3()
  const previous = new THREE.Vector3()
  const relative = new THREE.Vector3()
  return (time, dt) => {
    sub.whaleDistance = Infinity
    for (const visitor of visitors) {
      const { animal, i, path, stroke, large } = visitor
      const t = large
        ? ((time * 1.94) / path.getLength() + 0.008) % 1
        : (time * 0.024 + i * 0.097 + 0.012 * Math.sin(time * 0.31 + i)) % 1
      previous.copy(animal.position)
      const p = path.getPointAt(t, animal.position)
      path.getTangentAt(t, tangent)
      // Closest point along the body plus a forward margin for the next few strokes.
      relative.set(sub.x - p.x, 0, sub.z - p.z)
      const along = THREE.MathUtils.clamp(relative.dot(tangent), large ? -12 : -2, large ? 19 : 3)
      relative.addScaledVector(tangent, -along)
      const delta = -sub.y - p.y
      const dz = large ? 8 : 3
      const close = 1 - THREE.MathUtils.smoothstep(relative.length(), dz, large ? 24 : 9)
      const lift =
        Math.min(-p.y - (large ? 4.5 : 2.6), Math.max(0, dz + delta)) *
        (1 - THREE.MathUtils.smoothstep(delta, dz, dz + 7)) *
        close
      const elapsed = visitor.lastTime == null ? 0 : Math.max(0, Math.min(time - visitor.lastTime, 0.2))
      visitor.lastTime = time
      const speed = large ? 0.86 : 1.8
      const increment = (lift - visitor.offset) * (1 - Math.exp(-elapsed * (large ? 0.48 : 2.8)))
      visitor.offset += THREE.MathUtils.clamp(increment, -speed * elapsed, speed * elapsed)
      p.y += visitor.offset
      const d = Math.hypot(p.x - sub.x, p.y + sub.y, p.z - sub.z)
      animal.visible = d < (large ? 82 : 60)
      if (large) sub.whaleDistance = Math.min(sub.whaleDistance, d)
      if (!animal.visible) continue
      if (elapsed > 0 && previous.distanceTo(p) < 1 && previous.distanceToSquared(p) > 0.0000001)
        tangent.subVectors(p, previous).normalize()
      const pitch = THREE.MathUtils.clamp(Math.asin(tangent.y), -0.49, 0.49)
      path.getTangentAt((t + 0.019) % 1, ahead)
      path.getTangentAt((t + 0.981) % 1, behind)
      const turn = behind.z * ahead.x - behind.x * ahead.z
      const bank = large
        ? -0.3 * turn + 0.055 * Math.sin(t * tau * 4)
        : -0.24 - 0.16 * Math.cos(t * tau * 2 + i)
      animal.rotation.set(pitch, Math.atan2(-tangent.x, -tangent.z), bank, 'YXZ')
      if (large) stroke(time, turn)
      else stroke(time)
    }
    for (const jelly of swarm) {
      const { animal, x, y, z, size } = jelly
      animal.visible = Math.hypot(x - sub.x, z - sub.z, y - sub.y) < 56
      if (!animal.visible) continue
      const beat = time * (2.32 - 0.61 * size) + size * 82
      const drift = time * 0.14 + y
      const separation = animal.position.distanceTo(relative.set(sub.x, -sub.y, sub.z))
      // Pressure from the hull carries nearby bells and their long arms upwards.
      const lift = (1 - THREE.MathUtils.smoothstep(separation, 5, 17)) * 7
      jelly.lift += (lift - jelly.lift) * (1 - Math.exp(-1.35 * dt))
      animal.children[0].material.opacity =
        (0.58 + 0.18 * Math.cos(beat)) *
        THREE.MathUtils.smoothstep(y, 22, 83) *
        (1 - THREE.MathUtils.smoothstep(separation, 21, 38))
      animal.position.set(
        x + 2.1 * Math.sin(drift),
        -y + jelly.lift + Math.sin(drift * 1.3) * 1.4 + 0.28 * size * (Math.sin(beat) + 0.18 * Math.sin(2 * beat)),
        z + 0.87 * Math.cos(drift)
      )
      animal.rotation.set(0.17 * Math.cos(drift), drift * 0.36, -0.34 * Math.cos(drift * 0.83))
    }
  }
}
