import * as THREE from 'three'
import { obstruction, sub } from './ocean.js'

// Close side view of the actual animal or recovery frame. The spar runs left to
// right across the lens, even when the helm is facing away from the equipment.
export function rig(scene, camera, boat, signal) {
  const cable = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1, 1, 1, 6),
    new THREE.MeshBasicMaterial({ color: 0xffde89 }),
    24
  )
  const clip = new THREE.Mesh(
    new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ color: 0xffbd4f })
  )
  const origin = new THREE.Vector3()
  const focus = new THREE.Vector3()
  const end = new THREE.Vector3()
  const last = new THREE.Vector3()
  const current = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)
  const diff = new THREE.Vector3()
  const link = new THREE.Object3D()
  cable.frustumCulled = false
  scene.add(cable, clip)

  function drawLine(a, size) {
    origin.copy(boat.position)
    // Keep the lead entering the lens from outside the frame even when the
    // camera is tucked between the load and the hull.
    origin.y -= 0.83
    diff.subVectors(origin, end)
    if (!a.fish) diff.y = Math.max(0.9, diff.y)
    if (diff.length() < size * 5) origin.copy(end).addScaledVector(diff.normalize(), size * 5)
    const taut = a.held || a.surging || a.mode === 'lift' || (a.bit && a.mode === 'wait')
    const radius = a.fish ? size * 0.0048 : 0.021
    const slack = Math.min(size, origin.distanceTo(end) * 0.2) * (taut ? 0.035 : 0.38)
    last.copy(origin)
    for (let i = 1; i <= cable.count; i++) {
      const u = i / cable.count
      current.lerpVectors(origin, end, u)
      current.y -= Math.sin(u * Math.PI) * slack
      current.y += Math.sin(sub.time * 40 - u * 24) * Math.sin(u * Math.PI) * size * a.strain * 0.027
      diff.subVectors(current, last)
      link.position.lerpVectors(last, current, 0.5)
      link.scale.set(radius, diff.length() + radius, radius)
      link.quaternion.setFromUnitVectors(up, diff.normalize())
      link.updateMatrix()
      cable.setMatrixAt(i - 1, link.matrix)
      last.copy(current)
    }
    cable.instanceMatrix.needsUpdate = true
    cable.material.color.setHex(
      a.strain > 0.65 || (a.surging && a.held) ? 0xff5436 : taut ? 0xffdb80 : 0xabcac6
    )
    clip.position.copy(end)
    clip.scale.setScalar(radius * 5)
    clip.scale.y *= 1.65
  }

  return (equipment) => {
    const a = sub.line
    cable.visible = clip.visible = Boolean(a)
    if (!a) return
    const { anchor, target, fish, progress } = a
    const dx = anchor.x - sub.x,
      dz = anchor.z - sub.z
    const bearing = Math.hypot(dx, dz) > 0.25 ? Math.atan2(dz, dx) : sub.heading
    const ux = Math.cos(bearing),
      uz = Math.sin(bearing)
    const size = fish ? target.span : 1.4
    if (fish) {
      focus.set(target.x, -target.y, target.z)
      end.copy(target.mouth)
      if (a.mode === 'wait' && !a.bit)
        end.addScaledVector(diff.set(ux, 0, uz), -size * 0.36 * (1 - a.age / a.bite))
      // Follow the haul, allowing the animal to move inside the sights.
      focus.x -= ux * a.dart * 0.76
      focus.z -= uz * a.dart * 0.76
      focus.y += 0.07 * size * Math.sin(a.elapsed * 5)
    } else {
      const frame = equipment[target.id].model
      focus.copy(frame.position)
      focus.y += frame.userData.eye * 0.53
      frame.localToWorld(end.set(0, frame.userData.eye, 0))
      focus.y += 0.28 - progress * 0.55
    }
    drawLine(a, size)
    // Frame to the smaller display dimension, with a short push in on engagement.
    const height = (fish ? size * 4.96 : 7.65) * (1 + 0.17 * Math.exp(-a.elapsed * 6))
    const reach =
      height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, camera.aspect))
    let tilt = fish ? (fish.shape === 'flat' ? 0.65 : 0.1) : 0.38
    for (let i = 1; i <= 12; i++) {
      const r = (reach * i) / 12
      const roof = obstruction(focus.x - uz * r, focus.z + ux * r)
      tilt = Math.max(tilt, Math.atan2(-focus.y - roof + 0.3, r))
    }
    const lift = Math.min(-focus.y - 0.28, Math.sin(tilt) * reach)
    const side = Math.sqrt(Math.max(0, reach * reach - lift * lift))
    camera.position.set(focus.x - uz * side, focus.y + lift, focus.z + ux * side)
    camera.position.y += size * 0.025 * Math.sin(sub.time * 60) * Math.exp(-10 * (a.elapsed - a.miss))
    camera.lookAt(focus)
    camera.updateMatrixWorld()
    // The close lens sits outside the pressure hull. Never draw through its casing.
    boat.visible = false
    signal.position.lerpVectors(focus, camera.position, 0.38)
    signal.position.y += 0.6 * size
    signal.color.setHex(0xffedcc)
    signal.intensity = sub.light ? (fish ? 3.8 * size * size : 18) : 0
  }
}
