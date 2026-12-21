import * as THREE from 'three'
import { distance, obstruction, randomStream, sub, track } from './ocean.js'
import { campaign, depthLimit } from './campaign.js'
import { fish } from './catalog.js'

// Body depth, width, length and dorsal scale in the fish's local frame.
const forms = {
  silver: [0.16, 0.105, 1, 0.1],
  stripe: [0.185, 0.12, 1.06, 0.09],
  needle: [0.099, 0.08, 1.35, 0.06],
  eel: [0.1, 0.09, 1.52, 0.05],
  flat: [0.056, 0.35, 0.83, 0.04],
  bass: [0.25, 0.165, 1, 0.14],
  disc: [0.42, 0.16, 0.73, 0.34],
  spine: [0.29, 0.145, 0.9, 0.23],
  oval: [0.265, 0.107, 0.83, 0.12],
  lure: [0.32, 0.25, 0.82, 0.14]
}
function body(species) {
  const { shape, base, clue } = species
  const [height, width, length, fin] = forms[shape]
  const positions = [],
    colors = [],
    lights = []
  const dark = new THREE.Color(species.back),
    accent = new THREE.Color(species.fin)
  const pale = new THREE.Color(0xe3f2db)
  const glow = clue ? 3 : base >= 16 ? 1.5 : 0
  function tri(a, b, c, color, light = 0) {
    for (const v of [a, b, c]) {
      positions.push(v[0] * length, v[1], v[2])
      colors.push(color.r, color.g, color.b)
      lights.push(light)
    }
  }
  const long = shape === 'eel'
  const profile = long
    ? [0.2, 0.91, 1, 0.93, 0.8, 0.63, 0.35, 0.02]
    : [0.12, 0.69, 0.97, 1, 0.78, 0.45, 0.2, 0.13]
  const rings = profile.map((r, i) =>
    Array.from({ length: 12 }, (_, k) => {
      const angle = (k * Math.PI) / 6
      return [0.64 - i * 0.177, Math.cos(angle) * r * height, Math.sin(angle) * r * width]
    })
  )
  for (let i = 1; i < rings.length; i++) {
    for (let j = 0; j < 12; j++) {
      const a = rings[i - 1],
        b = rings[i],
        k = (j + 1) % 12
      const band = Math.min(j, 11 - j)
      const color = dark.clone().lerp(pale, (band / 5) ** 2 * 0.93)
      if (shape === 'stripe' && i % 2 === 0 && band < 2) color.multiplyScalar(0.36)
      if ((shape === 'spine' || base === 4) && i % 2 && band < 4) color.lerp(accent, 0.55)
      const spot = band === 3 && (clue || i % 2) && glow > 0
      tri(a[j], a[k], b[j], spot ? accent : color, spot ? glow : 0)
      tri(b[j], a[k], b[k], color)
    }
  }
  const black = new THREE.Color(0x031221)
  for (const side of [-1, 1]) {
    const tail = long ? 0.1 : shape === 'disc' ? 0.35 : 0.23
    tri([-0.48, 0, 0], [-0.91, side * tail, 0], [-0.73, 0, 0], accent, glow * 0.13)
    tri([0.22, 0, side * width], [0.05, -0.08, side * width], [-0.19, -0.16, side * (width + 0.19)], accent)
    // Gill cover, lateral line and fin rays remain legible at the line camera's distance.
    const rimColor = pale.clone().lerp(accent, 0.32)
    const gill = dark.clone().multiplyScalar(0.42)
    const g = side * width
    tri(
      [0.31, 0.56 * height, 0.82 * g],
      [0.22, 0.04 * height, 1.025 * g],
      [0.25, -0.56 * height, 0.83 * g],
      gill
    )
    tri(
      [0.32, 0.55 * height, 0.83 * g],
      [0.243, 0.04 * height, 1.03 * g],
      [0.26, -0.53 * height, 0.84 * g],
      rimColor
    )
    for (let k = 2; k < 6; k++) {
      const x = 0.64 - 0.177 * k
      const z = g * (profile[k] + 0.015)
      const next = g * (profile[k + 1] + 0.015)
      tri([x, 0, z], [x - 0.177, 0, next], [x, -height * 0.085, z], rimColor)
      if (shape === 'stripe') {
        tri(
          [x, height * 0.81 * profile[k], z * 0.63],
          [x - 0.062, height * 0.72 * profile[k], z * 0.72],
          [x - 0.12, 0.01, z * 0.99],
          gill
        )
      }
    }
    tri([0.63, 0, g * 0.16], [0.504, -height * 0.12, g * 0.61], [0.54, -height * 0.18, g * 0.56], black)
    const eye = [0.414, 0.24 * height, side * width * 0.89]
    for (const [radius, color] of [
      [0.052, pale],
      [0.034, black],
      [0.011, pale]
    ]) {
      const rim = (k) => [
        eye[0] + radius * Math.cos((k * Math.PI) / 5),
        eye[1] + radius * Math.sin((k * Math.PI) / 5),
        eye[2]
      ]
      for (let k = 0; k < 10; k++) tri(eye, rim(k), rim(k + 1), color, color === pale ? glow : 0)
      eye[2] += side * 0.003
      if (color === black) {
        eye[0] += 0.011
        eye[1] += 0.011
      }
    }
    if (base === 18 || base === 23)
      for (let j = 0; j < 3; j++) {
        const x = 0.64 - j * 0.055
        tri([x, 0, side * 0.042], [x - 0.04, 0, side * 0.04], [x - 0.02, -0.105, side * 0.05], pale)
      }
  }
  const spines = shape === 'spine' ? 6 : 1
  for (let i = 0; i < spines; i++) {
    const x = 0.29 - i * 0.095
    tri(
      [x, 0.6 * height, 0],
      [x - 0.18, height + fin - i * 0.033, 0],
      [x - (spines === 1 ? 0.56 : 0.21), 0.54 * height, 0],
      accent
    )
  }
  if (shape === 'disc') tri([0, -height * 0.8, 0], [-0.42, -height - fin, 0], [-0.44, 0, 0], accent)
  if (shape === 'lure' || clue) {
    tri([0.22, height * 0.8, 0], [0.46, height + 0.24, 0], [0.29, height * 0.82, 0], accent, 0.7)
    tri([0.46, height + 0.24, 0], [0.71, height + 0.16, 0], [0.64, height + 0.12, 0], accent, 4)
  }
  const g = new THREE.BufferGeometry()
  for (const [name, data, n] of [
    ['position', positions, 3],
    ['color', colors, 3],
    ['shine', lights, 1]
  ])
    g.setAttribute(name, new THREE.Float32BufferAttribute(data, n))
  g.computeVertexNormals()
  return g
}

// Stable animal IDs survive culling, selection and a school crossing the camera.
export function habitats() {
  const rand = randomStream(351),
    groups = []
  function add(id, leg, f, side = 0, extra = 0, feeding = false) {
    const a = track[leg],
      b = track[(leg + 1) % track.length],
      species = fish[id]
    const angle = Math.atan2(b.z - a.z, b.x - a.x)
    const x = a.x + (b.x - a.x) * f - Math.sin(angle) * side
    const z = a.z + (b.z - a.z) * f + Math.cos(angle) * side
    const y = feeding
      ? 1.6
      : Math.max(5, obstruction(x, z) - (species.shape === 'flat' ? 1.1 : 5 + rand() * 5) - extra)
    const swimmers = Array.from({ length: feeding ? 7 : species.count }, (_, index) => ({
      species,
      rest: 0,
      x,
      y,
      z,
      phase: rand() * 6.28,
      spread: rand(),
      index,
      direction: new THREE.Vector3(1, 0, 0),
      last: new THREE.Vector3(),
      fresh: true
    }))
    groups.push({ x, y, z, species, swimmers, feeding, phase: rand() * 6.28 })
  }
  // Two independent habitats per entry. The last leg also repopulates the ascent.
  for (let region = 0; region < 3; region++) {
    const start = region * 4
    for (let i = 0; i < 8; i++) {
      add(region * 8 + i, start + Math.floor(i / 2), 0.26 + (i % 2) * 0.46, (i % 2 ? 1 : -1) * 4)
      add(region * 8 + i, start + ((Math.floor(i / 2) + 2) % 4), 0.17 + (i % 2) * 0.44, i % 2 ? -6 : 6, 2)
    }
    for (let leg = 0; leg < 4; leg++) {
      for (const f of region === 0 && leg === 0 ? [] : [0.08, 0.45, 0.89])
        add(region * 8 + (leg % 2), start + leg, f, (leg % 2 ? 1 : -1) * 2)
    }
    add(24 + region * 2, start + 3, 0.84, -3)
    add(25 + region * 2, start + 2, 0.52, 4)
  }
  for (const leg of [12, 13])
    for (let i = 0; i < 6; i++) add(leg === 13 ? i : 16 + i, leg, 0.08 + i * 0.16, i % 2 ? -3 : 4)
  add(1, 0, 0.57, 4)
  add(4, 0, 0.76, -5)
  add(10, 6, 0.1, 4)
  // Small feeding parties break the surface and leave ripples above the main route.
  for (const leg of [0, 1, 2, 3, 4, 13]) add(leg === 4 ? 8 : 2, leg, 0.62, -6, 0, true)
  return groups
}
function clearView(origin, p) {
  for (let i = 1; i < 12; i++) {
    const u = i / 12
    if (
      obstruction(origin.x + (p.x - origin.x) * u, origin.z + (p.z - origin.z) * u) <
      origin.y + (p.y - origin.y) * u
    )
      return false
  }
  return true
}
export function shoals(scene, clock, disturb) {
  const groups = habitats(),
    dummy = new THREE.Object3D(),
    velocity = new THREE.Vector3(),
    ndc = new THREE.Vector3()
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock
    shader.vertexShader =
      'attribute float shine; varying float lightSpot; uniform float clock;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      vec3 transformed=position;
      float flex=max(0.,.32-position.x);
      transformed.z+=.135*flex*flex*sin(clock*7.+instanceMatrix[3].y*4.+position.x*4.);
      float beat = mod(clock,3.);
      float answer = exp(-80.*pow(abs(beat-.5),2.))+exp(-80.*pow(abs(beat-1.1),2.));
      lightSpot=shine*(shine>2.5?.3+1.45*answer:.7+.3*cos(clock*3.+instanceMatrix[3].y*.1));
    `
      )
    shader.fragmentShader =
      'varying float lightSpot;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      totalEmissiveRadiance += diffuseColor.rgb*(lightSpot+.17);
    `
      )
  }
  const meshes = fish.map((species) => {
    const n = groups.reduce((n, g) => n + (g.species === species ? g.swimmers.length : 0), 0)
    let finish = material
    if (species.id === 25 || species.id === 26) {
      finish = material.clone()
      finish.onBeforeCompile = material.onBeforeCompile
      finish.transparent = true
      finish.opacity = 0.73
    }
    const mesh = new THREE.InstancedMesh(body(species), finish, n)
    mesh.frustumCulled = false
    scene.add(mesh)
    return mesh
  })
  return (t, dt, camera) => {
    for (const mesh of meshes) mesh.count = 0
    let best = null,
      score = Infinity
    const eye = { x: camera.position.x, y: -camera.position.y, z: camera.position.z }
    const hooked = sub.line?.fish ? sub.line.target : null
    const reply = sub.reply && t - sub.reply.start < 4
    for (const g of groups) {
      const f = g.species
      if (f.clue && !campaign.active.includes(f.region)) continue
      if (distance(g, sub) > 57) continue
      const mesh = meshes[f.id]
      const solitary = f.count === 1
      const pace = f.shape === 'flat' ? 0.065 : f.shape === 'disc' ? 0.12 : solitary ? 0.19 : 0.28
      const turn = t * (pace + 0.012 * (f.id % 5)) + g.phase
      for (const a of g.swimmers) {
        if (t < a.rest) {
          a.fresh = true
          continue
        }
        const dart = solitary ? Math.sin(turn * 3) * 0.22 : 0
        const phase = turn + a.phase * (solitary ? 1 : 0.16) + dart
        const radius = (solitary ? 3 : 5) + a.spread * 3
        const jitter = solitary ? 0 : 2.6
        let x = g.x + radius * Math.cos(phase) + jitter * Math.cos(a.phase)
        let z = g.z + radius * Math.sin(phase) + jitter * Math.sin(a.phase)
        let y = g.y + Math.sin(a.phase + phase * 2) * (solitary ? 0.6 : 1.6)
        if (g.feeding) {
          const rise = Math.exp(5 * (Math.cos(t * 0.82 + a.phase) - 1))
          y = 0.09 + (g.y + a.spread * 0.6) * (1 - rise)
        }
        const dist = Math.hypot(x - sub.x, y - sub.y, z - sub.z)
        const age = sub.pulse ? t - sub.pulse.start - distance(sub.pulse, { x, y, z }) / 35 : 99
        const spook = dist < 30 && age > 0 && age < 2.8 ? Math.sin((Math.PI * age) / 2.8) : 0
        const scatter = reply
          ? Math.sin(((t - sub.reply.start) * Math.PI) / 4)
          : t < sub.scattered
            ? Math.sin(((sub.scattered - t) * Math.PI) / 6)
            : spook
        const push = Math.max(0, 7 - dist) / Math.max(0.1, dist)
        x += (x - sub.x) * push + scatter * 7 * Math.sin(a.phase)
        z += (z - sub.z) * push + scatter * 7 * Math.cos(a.phase)
        y += scatter * 2 * Math.sin(5 * a.phase)
        if (hooked === a) {
          const line = sub.line
          const { anchor, progress, surging, windup, age } = line
          const u = progress * 0.71
          const bearing = Math.atan2(anchor.z - sub.z, anchor.x - sub.x)
          const span = f.size * (0.93 + 0.15 * a.spread) * forms[f.shape][2]
          a.span = span
          const run = surging ? 0.43 : windup ? -0.18 : line.bit ? 0 : 0.14 * (1 - age / line.bite)
          line.dart = (line.dart ?? 0) + (span * run - (line.dart ?? 0)) * (1 - Math.exp(-dt * 11))
          x = anchor.x + (sub.x - anchor.x) * u + Math.cos(bearing) * line.dart
          z = anchor.z + (sub.z - anchor.z) * u + Math.sin(bearing) * line.dart
          y = anchor.y + (sub.y - anchor.y) * u + Math.sin(t * 4.8) * span * (surging ? 0.22 : 0.085)
        } else if (hooked) {
          // The rest of the school parts around the loaded line.
          const { anchor, progress } = sub.line
          const dx = x - (anchor.x + (sub.x - anchor.x) * progress * 0.71)
          const dz = z - (anchor.z + (sub.z - anchor.z) * progress * 0.71)
          const d = Math.hypot(dx, dz)
          const flee = (Math.max(0, 5 - d) * Math.min(1, sub.line.elapsed * 2)) / Math.max(0.01, d)
          x += dx * flee
          z += dz * flee
        }
        const bottom = obstruction(x, z)
        if (bottom < 3) continue
        y =
          f.shape === 'flat' && hooked !== a
            ? bottom - 0.47
            : Math.max(g.feeding ? 0.09 : 1.3, Math.min(bottom - 0.9, y))
        if (g.feeding) {
          const touching = y < 0.17
          if (touching && !a.touching) disturb?.(x, z)
          a.touching = touching
        }
        Object.assign(a, { x, y, z })
        dummy.position.set(x, -y, z)
        velocity.subVectors(dummy.position, a.last)
        if (a.fresh || velocity.lengthSq() > 2) a.direction.set(-Math.sin(phase), 0, Math.cos(phase))
        else if (velocity.lengthSq() > 0.000001)
          a.direction.lerp(velocity.normalize(), 1 - Math.exp(-dt * 7)).normalize()
        a.last.copy(dummy.position)
        a.fresh = false
        const v = a.direction
        dummy.rotation.set(
          0.12 * Math.sin(t * 2 + a.phase),
          Math.atan2(-v.z, v.x),
          Math.asin(THREE.MathUtils.clamp(v.y, -0.43, 0.43)),
          'YZX'
        )
        dummy.scale.setScalar(f.size * (0.93 + 0.15 * a.spread))
        if (hooked === a) {
          const { anchor, surging, windup } = sub.line
          const yaw = Math.atan2(anchor.z - sub.z, sub.x - anchor.x)
          const shake = Math.sin(t * (surging ? 18 : 6) + a.phase)
          dummy.rotation.set(
            0.12 * shake,
            yaw + shake * (surging ? 0.68 : 0.19),
            windup ? -0.28 : shake * (surging ? 0.39 : 0.1),
            'YZX'
          )
          a.mouth ??= new THREE.Vector3()
          dummy.localToWorld(a.mouth.set(0.64 * forms[f.shape][2], 0, 0))
        }
        dummy.updateMatrix()
        mesh.setMatrixAt(mesh.count++, dummy.matrix)
        if (hooked || scatter > 0.08 || y > depthLimit() || sub.docked) continue
        const d = distance(a, sub)
        if (d > 16 || (x - sub.x) * Math.sin(sub.heading) - (z - sub.z) * Math.cos(sub.heading) < d * 0.32)
          continue
        ndc.copy(dummy.position).project(camera)
        if (ndc.z > 1 || ndc.z < 0 || Math.abs(ndc.x) > 0.88 || Math.abs(ndc.y) > 0.78) continue
        if (Math.abs(ndc.x) < 0.12 && ndc.y < 0.03 && ndc.y > -0.4) continue
        const rank = d * 0.03 + Math.hypot(ndc.x, ndc.y) - (f.clue ? 0.7 : 0) - (a === sub.focus ? 0.26 : 0)
        if (rank < score && clearView(sub, a) && clearView(eye, a)) {
          score = rank
          best = a
          a.sx = (ndc.x + 1) * 50
          a.sy = (1 - ndc.y) * 50
        }
      }
    }
    sub.focus = best
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true
    }
  }
}
