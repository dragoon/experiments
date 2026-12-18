import * as THREE from 'three'
import { bake, oval } from './models.js'

// Half-span stations from the spine to the tip. The leading edge, trailing
// edge, thickness and camber describe both the head and the pectoral fins.
const stations = [
  [0, -1.46, 1.64, .39, 0], [.19, -1.46, 1.53, .38, 0],
  // Fold the feeding lobes flat along the cheeks in cruising posture.
  [.38, -1.48, 1.36, .345, 0], [.53, -1.53, 1.22, .29, -.035],
  [.67, -1.44, 1.11, .23, -.03], [.78, -1.28, 1.04, .19, .01],
  [.91, -1.07, .99, .165, .02], [1.09, -.95, .95, .15, .035],
  [1.32, -.83, .91, .138, .045], [1.59, -.694, .87, .125, .05],
  [1.9, -.54, .83, .107, .054], [2.21, -.37, .8, .093, .06],
  [2.51, -.19, .77, .079, .069], [2.79, -.02, .745, .064, .08],
  [3.04, .15, .73, .049, .095], [3.26, .33, .72, .037, .12],
  [3.44, .5, .705, .024, .154], [3.59, .68, .696, .006, .21]
]
const back = new THREE.Color(0x163348)
const belly = new THREE.Color(0xd3e3dc)
const rim = new THREE.Color(0x577f90)
const smooth = THREE.MathUtils.smoothstep

function skin() {
  const positions = [], colors = [], faces = [], markings = []
  const tint = new THREE.Color()
  const sides = 24
  const span = stations.slice(1).reverse().map(([x, ...profile]) => [-x, ...profile]).concat(stations)
  span.forEach(([x, nose, edge, height, camber], row) => {
    const w = Math.abs(x)
    for (let j = 0; j < sides; j++) {
      const a = j * 2 * Math.PI / sides
      const u = .5 - .5 * Math.cos(a)
      const z = nose + (edge - nose) * u
      const y = height * Math.sin(a) * (1.32 - .93 * u) + camber * (1 - 1.4 * u)
      positions.push(x, y, z)
      markings.push(w, z, Math.max(0, Math.sin(a)))
      if (j <= sides / 2) {
        tint.copy(back)
        tint.lerp(rim, .55 * smooth(u, .82, 1) + .25 * smooth(w, 2.5, 3.55))
      } else {
        tint.copy(belly).lerp(rim, .68 * smooth(w, 1.9, 3.48) + .26 * smooth(u, .73, .98))
      }
      colors.push(tint.r, tint.g, tint.b)
      if (!row) continue
      const b = row * sides + j, c = row * sides + (j + 1) % sides
      faces.push(b - sides, c - sides, b, b, c - sides, c)
    }
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('marking', new THREE.Float32BufferAttribute(markings, 3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

function details() {
  const head = new THREE.Group()
  oval(head, 0x061623, 0, -.039, -1.443, .46, .063, .049)
  oval(head, 0xd2e5dc, 0, -.106, -1.43, .416, .026, .048)
  for (const side of [-1, 1]) {
    oval(head, 0x294858, .728 * side, .042, -1.136, .134, .12, .166)
    oval(head, 0x95b6b2, .823 * side, .053, -1.17, .052, .067, .079)
    oval(head, 0x020e19, .853 * side, .055, -1.18, .038, .052, .058)
    for (let j = 0; j < 5; j++) {
      const z = -.73 + j * .153
      const y = -.337 - .007 * Math.sin(j * .9) + .01 * j
      const gill = oval(head, 0x486774, side * .35, y, z, .176 - j * .011, .018, .028, 8)
      gill.rotation.set(0, side * .21, side * .22)
    }
  }
  const dorsal = oval(head, 0x21394c, 0, .19, 1.22, .066, .286, .205, 8)
  dorsal.rotation.x = .69
  return bake(head)
}

export function manta() {
  const body = new THREE.Group()
  const material = new THREE.MeshLambertMaterial({ vertexColors: true })
  // Keep the saddle pattern in rest coordinates as the wings flex.
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec3 marking; varying vec3 saddle;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n saddle = marking;')
    shader.fragmentShader = 'varying vec3 saddle;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float w = saddle.x;
        float sweep = saddle.y + .99 - .53*w + .085*w*w;
        float patchSize = length(vec2((w - .92)*1.28, sweep * (3.1 + 1.45*w)));
        float stripe = (1. - smoothstep(.63, 1., patchSize)) * smoothstep(.1, .85, saddle.z);
        stripe *= smoothstep(.2, .51, w + .09*sin(9.*saddle.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.28,.44,.45), stripe);
      `)
  }
  const wings = new THREE.Mesh(skin(), material)
  const whip = new THREE.CylinderGeometry(.007, .06, 3.38, 6, 18)
  whip.rotateX(Math.PI / 2)
  whip.translate(0, .01, 2.97)
  const tail = new THREE.Mesh(whip, new THREE.MeshLambertMaterial({ color: 0x132f40 }))
  body.add(wings, tail, details())
  wings.castShadow = true
  return body
}

// Deform only nearby animals. Recompute normals on the curved surface so
// illumination rolls across the fins and their shadows follow the stroke.
export function animateManta(ray, phase) {
  const [wings, tail] = ray.children
  const rest = wings.geometry.attributes.position
  const straight = tail.geometry.attributes.position
  wings.geometry = wings.geometry.clone()
  tail.geometry = tail.geometry.clone()
  const p = wings.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage)
  const q = tail.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage)
  return time => {
    const beat = time * (1.52 + .07 * Math.sin(phase)) + phase + .26 * Math.sin(.55 * time + phase)
    for (let i = 0; i < rest.count; i++) {
      const x = rest.getX(i), z = rest.getZ(i)
      const reach = Math.max(0, Math.abs(x) - .68)
      const wave = beat - .49 * reach - z * .61
      const bend = .223 * reach * (Math.sin(wave) + .12 * Math.sin(2 * wave))
      p.setXY(i, x + Math.sign(x) * reach * (Math.cos(bend) - 1),
        rest.getY(i) + reach * Math.sin(bend) + .08 * reach * Math.cos(wave))
    }
    p.needsUpdate = true
    wings.geometry.computeVertexNormals()
    for (let i = 0; i < straight.count; i++) {
      const t = Math.max(0, straight.getZ(i) - 1.28)
      q.setXY(i, straight.getX(i) + t * t * (.044 + .025 * Math.cos(beat * .63 - t)),
        straight.getY(i) + t * (.082 * Math.sin(beat - .91 * t) - .064))
    }
    q.needsUpdate = true
  }
}
