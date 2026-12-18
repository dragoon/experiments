import * as THREE from 'three'
import { floor, randomStream, track, salvage } from './ocean.js'
import { bake, cylinder } from './models.js'

const tau = 2 * Math.PI
const random = randomStream(759)
const up = new THREE.Vector3(0, 1, 0)
const transform = new THREE.Object3D()

// A branching sea fan with tapered, angled twigs.
function fan() {
  const group = new THREE.Group()
  function branch(base, angle, size, n) {
    const vector = new THREE.Vector3(Math.sin(angle), Math.cos(angle), random() * .44 - .22)
    const mid = base.clone().addScaledVector(vector, size / 2)
    const stem = cylinder(group, n < 2 ? 0xff9061 : 0xc84236, mid.x, mid.y, mid.z, .019 + n * .012, size * 1.16, 5)
    stem.quaternion.setFromUnitVectors(up, vector.normalize())
    if (n === 0) return
    const tip = base.clone().addScaledVector(vector, size)
    branch(tip, angle * .8 + .31 + random() * .48, size * .82, n - 1)
    branch(tip, angle * .76 - .32 - random() * .45, size * .85, n - 1)
  }
  branch(new THREE.Vector3(), 0, .51, 4)
  return bake(group)
}

function sponge() {
  const group = new THREE.Group()
  for (let i = 0; i < 8; i++) {
    const x = Math.cos(i * 2.4) * .5
    const z = Math.sin(i * 2.4) * .5
    const h = .42 + random() * .85
    const radius = .106 + random() * .097
    cylinder(group, 0x675082, x, h / 2, z, radius, h, 7)
    cylinder(group, 0xffba59, x, h, z, radius * 1.1, .1, 7)
    cylinder(group, 0x231638, x, h + .056, z, radius * .78, .02, 7)
  }
  return bake(group)
}

function blades(clock) {
  const vertices = []
  const colors = []
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4
    const length = .4 + random() * .65
    const tint = new THREE.Color([0x11634d, 0x73933c, 0x188270, 0x426c39][i % 4])
    function edge(j, side) {
      const f = j / 9
      const width = .047 * side * Math.sin(.35 + 2.77 * f)
      const spread = f * (.34 + Math.sin(i) * .17) + Math.sin(f * 8 + i) * f * .12
      const x = Math.cos(angle) * spread + width * Math.sin(angle + f * 2)
      const z = Math.sin(angle) * spread + width * Math.cos(angle + f * 2)
      vertices.push(x, length * f, z)
      const v = .22 + f
      colors.push(tint.r * v, tint.g * v, tint.b * v)
    }
    for (let j = 0; j < 9; j++) {
      edge(j, -1)
      edge(j, 1)
      edge(j + 1, 1)
      edge(j, -1)
      edge(j + 1, 1)
      edge(j + 1, -1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  mat.onBeforeCompile = shader => {
    shader.uniforms.clock = clock
    shader.vertexShader = 'uniform float clock;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = position;
      float t = .82 * clock + instanceMatrix[3].x * .27 + instanceMatrix[3].z * .21;
      transformed.x += position.y * (.19 + .23 * sin(t + position.y * 3.));
      transformed.z += position.y * .12 * cos(t * 1.36 + position.y * 4.);
    `)
  }
  return new THREE.Mesh(g, mat)
}

function boulder() {
  const geometry = new THREE.IcosahedronGeometry(1, 2)
  const { position, normal } = geometry.attributes
  const n = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    const width = 1.18 - .19 * y + .07 * Math.sin(4 * z + 2 * x)
    position.setXYZ(i, width * x, y * (1.2 - .25 * y * y) + .12 * x * z, z)
    n.set(x / width, y / (1.2 - .75 * y * y), z).normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
  }
  const material = new THREE.MeshLambertMaterial()
  material.onBeforeCompile = shader => {
    const varying = 'varying vec3 stone;\n'
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n stone = position;')
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float vein = stone.y + .21 * stone.x + .05 * sin(stone.z * 7. + stone.x * 3.);
      diffuseColor.rgb *= .85 + .24 * stone.y + .06 * sin(vein * 18.);
      diffuseColor.rgb += vec3(.021,.039,.013) * smoothstep(.45,.95,vein);
    `)
  }
  return new THREE.Mesh(geometry, material)
}

export function reef(scene, clock) {
  const rock = boulder()
  const kelp = blades(clock)
  const coral = fan()
  const tubes = sponge()
  const glow = sponge()
  glow.material.emissive.setHex(0x07324a)
  const patches = new Map()
  function plant(model, x, z, width, height, color) {
    const key = Math.floor(x / 26) + ',' + Math.floor(z / 26)
    if (!patches.has(key)) patches.set(key, new Map())
    const patch = patches.get(key)
    if (!patch.has(model)) patch.set(model, [])
    transform.position.set(x, -floor(x, z) - .12, z)
    transform.scale.set(width, height, width)
    transform.rotation.set(0, random() * tau, 0)
    transform.updateMatrix()
    patch.get(model).push({ matrix: transform.matrix.clone(), color })
  }

  for (let i = 0; i < track.length; i++) {
    const a = track[i]
    const b = track[(i + 1) % track.length]
    const length = Math.hypot(b.x - a.x, b.z - a.z)
    for (let j = 0; j < length * 1.85; j++) {
      const t = random()
      const side = (random() < .5 ? 1 : -1) * (3 + random() ** 1.4 * 24)
      const x = a.x + t * (b.x - a.x) + (b.z - a.z) / length * side
      const z = a.z + t * (b.z - a.z) - (b.x - a.x) / length * side
      const y = floor(x, z)
      if (y < 2 || salvage.some(item => Math.hypot(x - item.x, z - item.z) < 3.5)) continue
      const size = .3 + random() ** 2 * (Math.abs(side) < 6 ? .83 : 2.6)
      const stone = new THREE.Color(y < 38 ? 0x265562 : 0x303554).multiplyScalar(.52 + random() * .8)
      plant(rock, x, z, size, size * .61, stone)
      if (random() < .42) continue
      for (let k = 0; k < 4; k++) {
        const px = x + (random() - .5) * 5
        const pz = z + (random() - .5) * 5
        const tall = y < 45 && Math.abs(side) > 7
        const h = .6 + random() ** 2 * (tall ? 10 : 1.8)
        if (y < 68 || random() < .22) plant(kelp, px, pz, .61 + h * .35, h, new THREE.Color(0xffffff))
      }
      if (random() < .56) {
        const model = y > 62 && random() < .28 ? glow : random() < .68 ? coral : tubes
        const s = .55 + random() * .93
        plant(model, x + size, z, s, s, new THREE.Color(0xffffff))
      }
    }
  }
  for (const [x, z, h] of [[-5,-7,2], [6,-5,1.4], [3,4,1.6], [5,-12,1.3], [-8,2,1.5]]) {
    plant(coral, x, z, h, h, new THREE.Color(0xffffff))
    plant(tubes, x + 1, z + .3, 1, 1, new THREE.Color(0xffffff))
  }
  for (const patch of patches.values()) {
    for (const [model, instances] of patch) {
      const group = new THREE.InstancedMesh(model.geometry, model.material, instances.length)
      instances.forEach(({ matrix, color }, i) => {
        group.setMatrixAt(i, matrix)
        group.setColorAt(i, color)
      })
      group.castShadow = group.receiveShadow = true
      scene.add(group)
    }
  }
}
