import * as THREE from 'three'
import { floor, obstruction, randomStream, sub, track } from './ocean.js'

// Local +X points toward the snout. Rings taper into the caudal peduncle.
function fishGeometry() {
  const positions = []
  const colors = []
  const rings = [
    [.65, .017, .018, -.012], [.53, .111, .073, .012], [.36, .193, .114, .023],
    [.22, .224, .123, .022], [.03, .215, .12, .027], [-.21, .158, .083, .02],
    [-.44, .081, .045, .008], [-.59, .038, .026, .015]
  ].map(([x, height, width, center]) => Array.from({ length: 10 }, (_, i) => {
    const a = i * Math.PI / 5
    return [x, center + Math.cos(a) * height, Math.sin(a) * width]
  }))
  function triangle(a, b, c, tint) {
    positions.push(...a, ...b, ...c)
    const color = new THREE.Color(tint)
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b)
  }
  const bands = [0x173c4d, 0x2a687c, 0x80b5bd, 0xcde0d1, 0xe4dfbe]
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1]
    const b = rings[i]
    for (let j = 0; j < 10; j++) {
      const k = (j + 1) % 10
      const band = Math.min(j, 9 - j)
      const color = i === 3 && band === 2 ? 0x53909b : bands[band]
      triangle(a[j], a[k], b[j], color)
      triangle(b[j], a[k], b[k], color)
    }
  }
  const gold = 0xe6a14c
  const fin = 0x376674
  triangle([.18,.21,0], [-.095,.349,0], [-.22,.15,0], fin)
  triangle([-.19,.14,0], [-.37,.189,0], [-.43,.06,0], fin)
  triangle([-.11,-.106,0], [-.35,-.18,0], [-.32,-.063,0], gold)
  for (const side of [-1, 1]) {
    const root = [-.53, .017 + side * .04, 0]
    const tip = [-.94, .017 + side * .269, 0]
    const notch = [-.742, .017, 0]
    triangle(root, tip, notch, gold)
    triangle(root, notch, [-.55, .017, 0], 0xb6783d)
    triangle([.23,.014,side*.126], [.1,-.065,side*.123], [-.11,-.132,side*.292], fin)
    // A pale iris catches the light even when the body rolls.
    for (const [r, z, color] of [[.046,.11,0xf1d493], [.029,.114,0x091a28]]) {
      const eye = [.46, .051, side * z]
      for (let i = 0; i < 7; i++) {
        const edge = j => [eye[0] + r * Math.cos(j * .898), eye[1] + r * Math.sin(j * .898), eye[2]]
        triangle(eye, edge(i), edge(i + 1), color)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}

export function shoals(scene, clock, disturb) {
  const random = randomStream(351)
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  material.onBeforeCompile = shader => {
    shader.uniforms.clock = clock
    shader.vertexShader = 'uniform float clock;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = position;
      float phase = instanceMatrix[3].y * 9. + clock * 8.;
      float flex = max(0., .22 - position.x);
      transformed.z += .145 * flex * flex * sin(phase + position.x * 4.);
    `)
  }
  const schools = [[-3, 8, -12], [5, 13, -24]]
  track.forEach((a, i) => {
    if (i === 0) return
    const b = track[(i + 1) % track.length]
    for (const t of [.16, .53, .84]) {
      const x = a.x + (b.x - a.x) * t
      const z = a.z + (b.z - a.z) * t
      const y = floor(x, z) - 4 - random() * 6
      if (y > 6 && y < 77) schools.push([x, y, z])
    }
  })
  const feeders = [[-17, 1.6, -25], [2, 1.6, -13], [-39, 1.6, -79], [-20, 1.6, -178],
    [-68, 1.6, -252], [36, 1.6, -332], [16, 1.6, 78]]
  const fish = new THREE.InstancedMesh(fishGeometry(), material, schools.length * 18 + feeders.length * 7)
  fish.frustumCulled = false
  scene.add(fish)
  const dummy = new THREE.Object3D()
  const swimmers = Array.from({ length: schools.length * 18 }, (_, i) => ({
    center: schools[Math.floor(i / 18)], phase: random() * 6.28,
    stagger: (random() - .5) * 1.48, height: (random() - .5) * 2.7,
    radius: 5 + random() * 4, size: .54 + random() * .49,
    offset: new THREE.Vector3(), previous: new THREE.Vector3(),
    direction: new THREE.Vector3(), initialized: false
  }))
  for (const center of feeders) {
    for (let i = 0; i < 7; i++) {
      swimmers.push({
        center, phase: random() * 6.28, stagger: (random() - .5) * 1.5,
        radius: 3 + random() * 2.4, size: .42 + random() * .32,
        height: random() * .6, feeding: true, touching: false,
        offset: new THREE.Vector3(), previous: new THREE.Vector3(),
        direction: new THREE.Vector3(), initialized: false
      })
    }
  }
  const swim = new THREE.Vector3()
  const flee = new THREE.Vector3()
  return function animate(time, dt) {
    let visible = 0
    for (const swimmer of swimmers) {
      const { center, phase, stagger, height, radius, size, offset, previous, direction } = swimmer
      if (Math.hypot(center[0] - sub.x, center[2] - sub.z) > 65) {
        swimmer.initialized = false
        swimmer.touching = false
        continue
      }
      const t = time * .29 + stagger + .09 * Math.sin(time * .53 + phase)
      const x = center[0] + radius * Math.sin(t)
      const z = center[2] + radius * Math.cos(t)
      // A short rise to feed, then a longer arc back down into the school.
      const rise = swimmer.feeding ? Math.exp(5 * (Math.cos(time * .82 + phase) - 1)) : 0
      const y = swimmer.feeding
        ? .09 + (center[1] + height) * (1 - rise)
        : center[1] + height + .39 * Math.sin(time * .94 + phase)
      const pulse = sub.pulse
      let startle = 0
      if (pulse) {
        const dist = Math.hypot(x - pulse.x, z - pulse.z, y - pulse.y)
        const age = time - pulse.start - dist / 35
        if (age > 0 && dist < 30) startle = Math.exp(-age * 2.6)
      }
      flee.set(x - sub.x, sub.y - y, z - sub.z)
      const avoidance = Math.max(0, 7 - flee.length())
      flee.normalize().multiplyScalar(avoidance + startle * 7)
      flee.y += startle * Math.sin(phase) * 4
      offset.lerp(flee, 1 - Math.exp(-dt * (startle > 0.1 ? 3 : 1.45)))
      dummy.position.set(x, -y, z).add(offset)
      const bottom = obstruction(dummy.position.x, dummy.position.z)
      if (bottom < 1.6) {
        swimmer.initialized = false
        swimmer.touching = false
        continue
      }
      dummy.position.y = Math.min(-.09, Math.max(dummy.position.y, 1.2 - bottom))
      const touching = dummy.position.y > -.17
      if (touching && !swimmer.touching) disturb(dummy.position.x, dummy.position.z)
      swimmer.touching = touching
      if (!swimmer.initialized) direction.set(Math.cos(t), 0, -Math.sin(t))
      else if (dt > 0) {
        swim.subVectors(dummy.position, previous).normalize()
        direction.lerp(swim, 1 - Math.exp(-dt * 7)).normalize()
      }
      swimmer.initialized = true
      previous.copy(dummy.position)
      const yaw = Math.atan2(-direction.z, direction.x)
      dummy.rotation.set(.17 * Math.sin(t + phase), yaw, Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1)), 'YZX')
      dummy.scale.setScalar(size)
      dummy.updateMatrix()
      fish.setMatrixAt(visible++, dummy.matrix)
    }
    fish.count = visible
    fish.instanceMatrix.needsUpdate = true
  }
}
