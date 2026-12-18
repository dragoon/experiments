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
  const r = large ? 14 : 10 + i * 2
  const c = Math.cos(heading ?? 0), s = Math.sin(heading ?? 0)
  for (let j = 0; j < 32; j++) {
    const angle = j * tau / 32
    // Broad ends leave the whale enough room to swing its tail in a turn.
    const stretch = large ? Math.tanh(2.1 * Math.sin(angle)) : 0
    const forward = r * Math.sin(angle) + 21 * stretch, across = r * Math.cos(angle)
    const px = x + forward * c - across * s
    const pz = z + forward * s + across * c
    let depth = y + 1.36 * Math.sin(2 * angle + i)
    const length = large ? r + 44.1 * (1 - stretch * stretch) : r
    const yaw = (heading ?? 0) + Math.atan2(-r * Math.sin(angle), length * Math.cos(angle))
    for (const span of large ? [-6, 0, 6] : [-3, 0, 3]) {
      for (const reach of large ? [-11, 0, 11] : [0]) {
        const limit = obstruction(px - span * Math.sin(yaw) + reach * Math.cos(yaw),
          pz + span * Math.cos(yaw) + reach * Math.sin(yaw))
        depth = Math.min(depth, limit - (large ? 5 : 3))
      }
    }
    points.push(new THREE.Vector3(px, -Math.max(3.1, depth), pz))
  }
  const heights = points.map(p => p.y)
  points.forEach((p, j) => {
    for (let k = -4; k <= 4; k++) {
      p.y = Math.max(p.y, heights[(j + k + points.length) % points.length] - .21 * k * k)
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
  for (const [leg, count] of [[1, 2], [3, 3], [5, 2], [6, 1], [9, 1], [13, 2]]) {
    const a = track[leg]
    const b = track[(leg + 1) % track.length]
    const large = leg === 6 || leg === 9
    for (let i = 0; i < count; i++) {
      const animal = (large ? giant : ray).clone()
      const t = leg === 1 ? .06 : .48
      const x = a.x + (b.x - a.x) * t
      const z = a.z + (b.z - a.z) * t
      const y = a.depth + (b.depth - a.depth) * t - (large ? 16 : 9) - i * 1.5
      animal.scale.setScalar(large ? 1.28 : 1 - i * .16)
      const heading = large ? Math.atan2(b.z - a.z, b.x - a.x) : undefined
      const path = glidePath(x, y, z, i, heading)
      const stroke = large ? animateWhale(animal) : animateManta(animal, leg * 1.23 + i * 2.38)
      visitors.push({ animal, x, y, z, i, path, stroke, large })
      scene.add(animal)
    }
  }
  for (const leg of [6, 7, 8, 9, 10, 11, 12]) {
    const a = track[leg]
    const b = track[leg+1]
    for (let i = 0; i < 34; i++) {
      const t = rand()
      const x = a.x + (b.x - a.x) * t + rand() * 34 - 17
      const z = a.z + (b.z - a.z) * t + rand() * 34 - 17
      const y = floor(x, z) - 5 - rand() * 15
      if (y < 37) continue
      const animal = jelly.clone()
      animal.position.set(x, -y, z)
      animal.scale.setScalar(.27 + rand() * .86)
      scene.add(animal)
      swarm.push({ animal, x, y, z, size: animal.scale.x })
    }
  }
  const tangent = new THREE.Vector3()
  const ahead = new THREE.Vector3()
  const behind = new THREE.Vector3()
  return time => {
    for (const {animal, x, y, z, i, path, stroke, large} of visitors) {
      animal.visible = Math.hypot(x-sub.x, z-sub.z, y-sub.y) < (large ? 112 : 76)
      if (!animal.visible) continue
      const t = large ? time * .012 % 1 : (time * .024 + i * .097 + .012 * Math.sin(time * .31 + i)) % 1
      const p = path.getPointAt(t, animal.position)
      path.getTangentAt(t, tangent)
      const proximity = Math.hypot(p.x - sub.x, p.z - sub.z)
      const lift = THREE.MathUtils.clamp((large ? 6 : 3.25) - sub.y - p.y, 0, large ? 9 : 4.5)
      const approach = THREE.MathUtils.smoothstep(p.y + sub.y, large ? -12 : -6, large ? -4 : -2)
      const near = large ? THREE.MathUtils.smoothstep(proximity, 9, 23) : THREE.MathUtils.smoothstep(proximity, 2, 8)
      p.y += Math.min(-p.y - 2.6, lift * approach * (1 - near))
      const pitch = Math.atan2(tangent.y, Math.hypot(tangent.x, tangent.z))
      const bank = large ? -.09 + .12 * Math.cos(t * tau * 2) : -.24 - .16 * Math.cos(t * tau * 2 + i)
      animal.rotation.set(pitch, Math.atan2(-tangent.x, -tangent.z), bank, 'YXZ')
      if (large) {
        path.getTangentAt((t + .035) % 1, ahead)
        path.getTangentAt((t + .965) % 1, behind)
        stroke(time, behind.z * ahead.x - behind.x * ahead.z)
      } else stroke(time)
    }
    for (const {animal, x, y, z, size} of swarm) {
      animal.visible = Math.hypot(x-sub.x, z-sub.z, y-sub.y) < 56
      if (!animal.visible) continue
      const beat = time * (2.32 - .61 * size) + size * 82
      const drift = time * .29 + y
      animal.position.set(x + 1.34 * Math.sin(drift),
        -y + Math.sin(drift * 1.3) * .94 + .15 * size * Math.sin(beat),
        z + .87 * Math.cos(drift))
      animal.rotation.set(.27 * Math.cos(drift), drift * .36, -.34 * Math.cos(drift * .83))
    }
  }
}
