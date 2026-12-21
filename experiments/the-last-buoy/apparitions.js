import * as THREE from 'three'
import { lamp } from './models.js'
import { sub, obstruction, randomStream } from './ocean.js'

const tau = Math.PI * 2
const { sin, cos, pow } = Math
const smooth = THREE.MathUtils.smoothstep
const ink = 0x020611
const teal = 0x155466
const bone = 0x70e4d0
const ember = 0xff753a
const v = new THREE.Vector3()

// Flexible skins share indexed geometry between frames. u follows the spine,
// v wraps the body (or runs across the webbing of a fin).
function skin(parent, n, m, paint, opacity = 1) {
  const geo = new THREE.BufferGeometry()
  const points = new THREE.BufferAttribute(new Float32Array((n + 1) * (m + 1) * 3), 3)
  const colors = [],
    tri = []
  const tint = new THREE.Color()
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const k = i * (m + 1) + j
      tint.set(paint(i / n, j / m)).toArray(colors, 3 * k)
      if (i < n && j < m) tri.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1)
    }
  geo.setIndex(tri)
  geo.setAttribute('position', points)
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1
  })
  const mesh = new THREE.Mesh(geo, material)
  mesh.frustumCulled = false
  parent.add(mesh)
  function update(position) {
    let k = 0
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        position(i / n, j / m, v)
        points.setXYZ(k++, v.x, v.y, v.z)
      }
    points.needsUpdate = true
  }
  return { mesh, update }
}

function filament(parent, light, width = 0.07, segments = 26) {
  const strip = skin(parent, segments, 5, (u, v) => (u > 0.94 ? light : v < 0.44 ? 0x123244 : ink))
  return (path) =>
    strip.update((u, w, p) => {
      path(u, p)
      const r = width * (1 - u * 0.87)
      p.x += r * cos(w * tau)
      p.z += r * sin(w * tau)
      p.y += r * sin(w * tau)
    })
}

function falseSchool(root) {
  // Individual fork-tailed slivers lock into two serrated jaws.
  const geo = new THREE.BufferGeometry()
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [-0.58, 0.25, 0, -0.42, 0, 0, -0.58, -0.25, 0, 0, 0.18, 0, 0.62, 0, 0, 0, -0.18, 0, 0, 0, 0.13],
      3
    )
  )
  geo.setIndex([0, 2, 6, 1, 3, 6, 3, 4, 6, 4, 5, 6, 5, 1, 6])
  const fish = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 316)
  fish.frustumCulled = false
  const rand = randomStream(86),
    dummy = new THREE.Object3D()
  const data = Array.from({ length: fish.count }, (_, i) => {
    fish.setColorAt(i, new THREE.Color([0x92e1dd, 0x296471, 0x04121b, 0x26495b, 0x152432][i % 5]))
    return [rand(), tau * rand(), rand(), rand() * tau]
  })
  root.add(fish)
  const eye = lamp(root, 0xfc594b, 2.74, 1.6, 1.15, 0.16)
  return (t, e) => {
    const gather = e.phase === 'leave' ? 1 - smooth(e.age - e.phaseAt, 0, 1.3) : smooth(e.age, 0.8, 3.1)
    const open = e.phase === 'wind' ? 1 : 0.16 + 0.14 * sin(t * 2)
    eye.scale.setScalar(gather * (1 + 0.16 * sin(t * 8)))
    data.forEach(([u, a, r, b], i) => {
      const radius = (0.4 + 0.8 * r) * Math.sin(u * Math.PI) ** 0.65
      const loose = (1 - gather) * 3.6
      let x = u * 10 - 5
      let y = Math.sin(a) * radius * 1.77 + Math.sin(x * 0.52 - t * 3) * 0.24
      if (u < 0.23) y += (0.23 - u) * sin(a) * 10
      if (u > 0.67) y += Math.sign(Math.sin(a)) * open * (u - 0.67) * 4.8
      dummy.position.set(
        x + loose * cos(b + t),
        y + loose * sin(t * 0.71 + b) + 0.9,
        cos(a) * radius + loose * cos(t * 0.4 + b)
      )
      dummy.rotation.set(
        0.26 * sin(t + b),
        0.35 * sin(b + t * 6),
        i % 8 === 0 && u > 0.7 ? 1.46 : 0.21 * sin(t * 3 + a)
      )
      dummy.scale.setScalar(0.36 + 0.51 * r)
      dummy.updateMatrix()
      fish.setMatrixAt(i, dummy.matrix)
    })
    fish.instanceMatrix.needsUpdate = true
  }
}

function passenger(root) {
  const wing = skin(root, 84, 24, (u, w) => {
    const radius = Math.abs(u * 2 - 1)
    const rib = Math.sin(radius * 62 + w * 4)
    return w < 0.042 ? 0x184453 : rib > 0.88 ? 0x102536 : radius < 0.1 ? 0x081322 : ink
  })
  const barbs = Array.from({ length: 5 }, () => filament(root, 0x7bd6ca, 0.14))
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) lamp(root, bone, side * (0.64 + 0.28 * i), -0.44, 1.8 - i * 0.35, 0.058)
  }
  return (t, e) => {
    wing.update((u, w, p) => {
      const x = 2 * u - 1,
        r = Math.abs(x)
      const chord = (1 - r ** 1.5) * (6.5 + 1.4 * cos(x * 7))
      p.set(
        12 * x,
        1.85 * r * sin(t * 2.1 - 3 * r) - 0.65 * sin(Math.PI * w) * (1 - r),
        3.5 - 5 * r - w * chord
      )
    })
    barbs.forEach((arm, i) =>
      arm((u, p) =>
        p.set(
          (i - 2) * (0.42 + u) + 0.68 * u * sin(u * 6 - t * 2 + i),
          -0.2 + u * cos(t * 2 - i + 7 * u),
          -2 - u * (11 - Math.abs(i - 2) * 2)
        )
      )
    )
  }
}

function listener(root) {
  const body = skin(root, 58, 18, (u, w) =>
    w < 0.1 || w > 0.91 ? 0x214057 : sin(u * 87) > 0.78 ? teal : ink
  )
  const fans = [-1, 1].map((side) => {
    const fan = skin(root, 28, 8, (u, w) => (w === 1 ? bone : sin(u * 65) > 0.55 ? 0x247581 : 0x0b2136), 0.9)
    const eye = lamp(root, bone, 0.97, 1.25 + side * 0.23, 1, 0.093)
    return { fan, side, eye }
  })
  return (t, e) => {
    const listen = e.phase === 'wind' ? 1.65 : 0.78 + 0.14 * cos(2 * t)
    body.update((u, w, p) => {
      const r = 0.96 * pow(sin(Math.PI * u), 0.48) * (1.45 - u)
      p.set(
        2.4 - u * 12,
        1.25 + r * sin(tau * w) + u * sin(9 * u - 3 * t),
        r * cos(tau * w) + u * u * 1.7 * cos(u * 11 - t * 3)
      )
    })
    for (const { fan, side } of fans)
      fan.update((u, w, p) => {
        const a = (u - 0.5) * 2.55
        const radius = listen * (0.97 + 0.75 * w) * (1 + 0.055 * cos(64 * u))
        p.set(0.7 - radius * sin(a), 1.1 + side * radius * cos(a), w * 0.86 + 0.32 * sin(t * 3 + u * 7))
      })
    for (const { eye } of fans) eye.scale.setScalar(listen)
  }
}

function lanterns(root) {
  const colony = Array.from({ length: 5 }, (_, i) => {
    const lantern = new THREE.Group()
    root.add(lantern)
    const hood = skin(
      lantern,
      12,
      18,
      (u, w) => (u > 0.85 ? 0xffc179 : sin(w * tau * 6) > 0.6 ? 0xa05227 : 0x4c2019),
      0.73
    )
    const bulb = lamp(lantern, ember, 0, 0, 0, 0.23)
    return { lantern, hood, bulb, cord: filament(root, ember, 0.055), i }
  })
  return (t, e) => {
    for (const { lantern, hood, bulb, cord, i } of colony) {
      const a = i * 1.63 + t * 0.69
      const spread = 1.45 + smooth(e.age, 1, 7) * 2.15
      const x = (i - 2) * spread + sin(a),
        y = 1 + 1.18 * cos(a),
        z = 1.2 * sin(a * 0.54)
      lantern.position.set(x, y, z)
      bulb.scale.setScalar(1.15 + 0.42 * sin(t * 3 - i * 1.7))
      hood.update((u, w, p) => {
        const r = sin(u * 2.3) * (0.76 + 0.12 * sin(a * 2)) * (1 + 0.06 * cos(6 * tau * w))
        p.set(r * cos(tau * w), 0.84 - u * 1.1, r * sin(tau * w))
      })
      cord((u, p) => p.set(x * (1 - u * u) + 0.41 * sin(7 * u + a) * u, y - u * 5.8, z - 2 * u))
    }
  }
}

function collector(root) {
  const hood = skin(root, 24, 20, (u, w) => (u > 0.84 ? 0x553147 : sin(w * 44) > 0.82 ? 0x263350 : 0x090a1b))
  const claws = Array.from({ length: 9 }, () => filament(root, 0xff9e70, 0.17))
  const eye = lamp(root, 0xff905d, 0, 0.02, 1, 0.19)
  return (t, e) => {
    const reach = smooth(e.age, 0, 2.4) * (e.resolved ? 0.3 : 1)
    hood.update((u, w, p) => {
      const r = pow(Math.sin(u * 2.53), 0.68) * (1.04 + 0.15 * sin(5 * t + u * 4))
      p.set(r * cos(w * tau), 2 - u * 2.6, r * sin(w * tau))
    })
    eye.scale.y = 0.44 + 0.43 * sin(t * 4) ** 2
    claws.forEach((arm, i) =>
      arm((u, p) => {
        const a = i * 2.4,
          curl = sin(u * 6 - t * 3 + a) * u
        p.set(
          cos(a) * (0.63 + u * 1.6) + curl * 0.81 - u * u * reach * 3.3,
          -0.32 - u * (3.4 + sin(a) * 1.4) + u * u * reach * 2.8 + 0.55 * curl,
          sin(a) * (0.62 + u * 1.6) + u * reach * 1.3
        )
      })
    )
  }
}

function veil(root) {
  const lace = Array.from({ length: 3 }, (_, i) =>
    skin(
      root,
      76,
      28,
      (u, w) => {
        const vein = sin(100 * u + 6 * w) + cos(26 * w + 14 * u)
        return vein > 1.64 ? 0xafffe5 : vein > 1.12 ? 0x35b8be : i === 2 ? 0x60428e : 0x08627b
      },
      0.32
    )
  )
  return (t, e) => {
    lace.forEach((sheet, i) => {
      sheet.mesh.material.opacity = (sub.light ? 0.28 : 0.075) * (e.resolved ? 0.35 : 1)
      sheet.update((u, w, p) => {
        const a = u * tau * 2.6 + t * 0.9 + i
        p.set(
          (u - 0.5) * 21 + sin(w * 6 + a) * 0.62,
          2.2 + 2 * cos(a) - w * (6 + 1.3 * sin(a * 3)) + i * 0.9,
          i * 1.15 + 1.4 * sin(a + w * 3) + 0.66 * cos(u * 42 + w * 6 + t)
        )
      })
    })
  }
}

function sleeper(root) {
  const rand = randomStream(69)
  const shell = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1),
    new THREE.MeshStandardMaterial({ flatShading: true }),
    72
  )
  const dummy = new THREE.Object3D()
  const plates = Array.from({ length: shell.count }, (_, i) => {
    shell.setColorAt(i, new THREE.Color([0x254052, 0x47544c, 0x304354, 0x62524d][i % 4]))
    return [rand() * tau, Math.sqrt(rand()), rand()]
  })
  shell.frustumCulled = false
  root.add(shell)
  const eyes = [-1, 0, 1].map((i) => lamp(root, ember, i * 1.07, 1.86, 3.25, 0.17))
  const legs = Array.from({ length: 8 }, () => filament(root, ember, 0.39))
  return (t, e) => {
    const open = 0.12 + Math.min(1, e.charge ?? 0) * 0.86 + 0.09 * sin(t * 1.63)
    plates.forEach(([a, r, size], i) => {
      const x = cos(a) * r
      dummy.position.set(x * 6, 1.3 + (1 - r) * 2 + open * (1.6 - r), -1 + sin(a) * r * 3)
      dummy.scale.set(1.6 - r * 0.52, 1 + size * 2.2 + open * size, 1.85 - r * 0.43)
      dummy.rotation.set(r * 0.42, a, x * -0.72)
      dummy.updateMatrix()
      shell.setMatrixAt(i, dummy.matrix)
    })
    shell.instanceMatrix.needsUpdate = true
    eyes.forEach((eye, i) => {
      eye.scale.set(1.35, Math.max(0.1, open), 1)
      eye.position.y = 1.65 + open * 0.65 + 0.11 * sin(i * 4)
    })
    legs.forEach((arm, i) =>
      arm((u, p) => {
        const s = i % 2 ? 1 : -1
        p.set(
          s * (2.2 + u * (4 + i * 0.38)),
          1.4 + Math.sin(u * Math.PI) * (2.2 + open * 2) - 2 * u,
          2.3 - i * 0.46 + 1.5 * u
        )
      })
    )
  }
}

function answer(root) {
  const lips = [-1, 1].map(() =>
    skin(root, 70, 20, (u, w) => (w < 0.1 ? 0x1f4852 : cos(u * 82) > 0.75 ? 0x0a1c32 : ink))
  )
  const baleen = Array.from({ length: 27 }, () => filament(root, 0x93fff2, 0.31, 15))
  const eyes = Array.from({ length: 19 }, (_, i) => lamp(root, 0x45fadb, (i - 9) * 1.2, 2, 3, 0.125))
  return (t, e) => {
    const gape = (e.phase === 'wind' || e.branch ? 2.5 : 1.2) * smooth(e.age, 1, 5) + 0.24 * sin(t * 1.8)
    lips.forEach((jaw, i) =>
      jaw.update((u, w, p) => {
        const x = 2 * u - 1,
          r = Math.sqrt(Math.max(0, 1 - x * x))
        p.set(20 * x, (i ? 1 : -1) * r * (gape + 2.8 + 2.8 * sin(w * tau)), (4 * cos(w * tau) + 1) * r)
      })
    )
    eyes.forEach((eye, i) => {
      eye.position.y = gape + 2.4 - 0.012 * (i - 9) ** 2
      eye.position.z = 5.25 - 0.01 * (i - 9) ** 2
      eye.scale.setScalar(0.72 + 0.63 * sin(t * 2.2 - i * 0.42) ** 6)
    })
    baleen.forEach((arm, i) =>
      arm((u, p) => {
        const x = i - 13
        p.set(
          x * 1.16 + 0.65 * u * sin(u * 7 - i + t),
          gape + 2 - u * (gape * 2 + 2.8 + 0.42 * cos(i * 5)),
          1 + sin(i) * 0.62 - u * 1.2
        )
      })
    )
  }
}

export function apparitions(scene, camera, shadow) {
  const root = new THREE.Group()
  scene.add(root)
  const shapes = [falseSchool, passenger, listener, lanterns, collector, veil, sleeper, answer].map(
    (build) => {
      const obj = new THREE.Group()
      const move = build(obj)
      root.add(obj)
      return { obj, move }
    }
  )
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
    shapes.forEach(({ obj }, i) => (obj.visible = i === id))
    const { move } = shapes[id]
    if (id === 1) {
      // Let the seabed silhouette reach the pilot before the trailing fins cross the lens.
      camera.getWorldDirection(axis)
      axis.y = 0
      axis.normalize()
      const dt = age - e.passAt
      const along = 5.2 - dt * 10
      const side = e.side * (1.4 + dt * 2.6)
      root.position.copy(camera.position).addScaledVector(axis, along)
      root.position.x -= axis.z * side
      root.position.z += axis.x * side
      root.position.y = Math.min(-0.65, camera.position.y + 0.32 + Math.max(0, along - 5) * 0.2)
      root.rotation.y = Math.atan2(-axis.x, -axis.z)
      root.rotation.z = e.side * 0.12
      const lead = -dt * 8 - 6
      shadow.value.set(sub.x + axis.x * lead, sub.z + axis.z * lead, root.rotation.y, size)
      root.scale.multiplyScalar(smooth(dt, -1.6, -0.8))
    } else if (id === 4 && sub.line) {
      const span = sub.line.fish ? sub.line.target.span : 1.5
      const width = span * Math.min(1, camera.aspect)
      camera.getWorldDirection(axis)
      root.position.copy(camera.position).addScaledVector(axis, (span * 2.15) / Math.min(1, camera.aspect))
      root.quaternion.copy(camera.quaternion)
      const recoil = e.resolved ? smooth(age - e.phaseAt, 0, 1.3) : 0
      root.translateX(span * (2.1 - 0.9 * smooth(age, 0, 2.25) + 2 * recoil))
      root.translateY(0.35 * width)
      root.scale.setScalar(size * 0.38 * span * (1 - recoil))
    } else if (id === 6) {
      root.position.y = -obstruction(e.x, e.z)
    } else if (id === 7) {
      root.position.y += 3.6 - 11 * Math.exp(-age * 0.6)
      root.rotation.z = 0.09 * sin(age * 0.6)
    } else if (id === 2) {
      root.rotation.y += 0.78 * sin(age * 0.83)
    }
    move(t, e)
  }
}
