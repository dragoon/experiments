import * as THREE from 'three'
import { lamp } from './models.js'
import { sub, obstruction } from './ocean.js'

import { answer } from './answer.js'
import { listener } from './listener.js'
import { falseSchool, passenger, lanterns } from './shoal-horrors.js'
import { collector, veil, sleeper } from './trench-horrors.js'

const smooth = THREE.MathUtils.smoothstep
const { sin, cos } = Math
export function apparitions(scene, camera, shadow) {
  const root = new THREE.Group()
  scene.add(root)
  const builders = [falseSchool, passenger, listener, lanterns, collector, veil, sleeper, answer]
  const shapes = []
  let active
  const lure = lamp(scene, 0x6bffdb, 0, 0, 0, 0.18)
  const axis = new THREE.Vector3()
  return (t) => {
    const e = sub.ending?.branch === 'send' ? sub.ending : sub.event
    shadow.value.w = 0
    lure.visible = !!sub.decoy
    if (lure.visible) {
      const d = sub.decoy
      lure.position.set(d.x, -d.y + 0.2 * sin(t * 3), d.z)
      lure.scale.setScalar(0.6 + 0.85 * cos(((t - d.start) * Math.PI) / 1.2) ** 12)
    }
    root.visible = !!e
    if (!e) return
    const { id, age } = e
    const remaining = (e.branch ? 13 : e.duration) - age
    const fade = e.site && !e.resolved ? 1 : smooth(remaining, 0, 2)
    const size = smooth(age, 0, id === 4 ? 0.8 : 1.65) * fade
    root.position.set(e.x, -e.y, e.z)
    root.rotation.set(0, Math.atan2(sub.x - e.x, sub.z - e.z), 0)
    root.scale.setScalar(Math.max(0.001, size))
    if (!shapes[id]) {
      const obj = new THREE.Group()
      root.add(obj)
      shapes[id] = { obj, move: builders[id](obj) }
    }
    if (active !== shapes[id]) {
      if (active) active.obj.visible = false
      active = shapes[id]
      active.obj.visible = true
    }
    if (id === 1) {
      // Let the seabed silhouette reach the pilot before the trailing fins cross the lens.
      camera.getWorldDirection(axis)
      axis.y = 0
      axis.normalize()
      const dt = age - e.passAt
      const along = 5.2 - dt * 10
      const side = e.side * (1.7 + dt * 2.6 + 10 * smooth(camera.position.y, -3.1, -1.3))
      root.position.copy(camera.position).addScaledVector(axis, along)
      root.position.x -= axis.z * side
      root.position.z += axis.x * side
      root.position.y = Math.min(-0.65, camera.position.y + 2.35 - 3.45 * smooth(along, 4, 17))
      root.rotation.y = Math.atan2(-axis.x, -axis.z)
      root.rotation.z = e.side * 0.12
      const lead = -dt * 8 - 6
      shadow.value.set(sub.x + axis.x * lead, sub.z + axis.z * lead, root.rotation.y, size)
      root.scale.multiplyScalar(Math.max(0.001, smooth(dt, -1.88, -1.01)))
    } else if (id === 4 && sub.line) {
      const span = sub.line.fish ? sub.line.target.span : 1.5
      const width = span * Math.min(1, camera.aspect)
      camera.getWorldDirection(axis)
      root.position.copy(camera.position).addScaledVector(axis, (span * 2.15) / Math.min(1, camera.aspect))
      root.quaternion.copy(camera.quaternion)
      const recoil = e.resolved ? smooth(age - e.phaseAt, 0, 1.3) : 0
      root.translateX(span * (2.1 - 0.9 * smooth(age, 0, 2.25) + 2 * recoil))
      root.translateY(0.18 * width)
      root.scale.setScalar(Math.max(0.001, size * 0.34 * span * (1 - recoil)))
    } else if (id === 6) {
      root.position.y = -obstruction(e.x, e.z)
    } else if (id === 7) {
      // This animal swims past at full scale. Its flank enters and leaves through the haze.
      root.scale.setScalar(1)
    }
    active.move(t, e, camera.aspect)
  }
}
