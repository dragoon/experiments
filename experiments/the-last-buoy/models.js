import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const steel = 0x293841
const brass = 0xc57627
const yellow = 0xffb528
const black = 0x101e29
const rim = 0x95aaa4
const materials = new Map()

function part(parent, geometry, color, x, y, z) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, flatShading: true }))
  const mesh = new THREE.Mesh(geometry, materials.get(color))
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

export function box(parent, color, x, y, z, w, h, d) {
  return part(parent, new THREE.BoxGeometry(w, h, d), color, x, y, z)
}

export function cylinder(parent, color, x, y, z, radius, length, sides = 10) {
  return part(parent, new THREE.CylinderGeometry(radius, radius, length, sides), color, x, y, z)
}

export function oval(parent, color, x, y, z, w, h, d, sides = 12) {
  const mesh = part(parent, new THREE.SphereGeometry(1, sides, Math.ceil(sides * .63)), color, x, y, z)
  mesh.scale.set(w, h, d)
  return mesh
}

// Bake rigid assemblies into one vertex-colored draw call, leaving moving parts separate.
export function bake(parent) {
  const geometry = parent.children.map(mesh => {
    mesh.updateMatrix()
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
    g.applyMatrix4(mesh.matrix)
    g.deleteAttribute('uv')
    g.computeVertexNormals()
    const colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) mesh.material.color.toArray(colors, i)
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    mesh.geometry.dispose()
    return g
  })
  parent.clear()
  const combined = new THREE.Mesh(mergeGeometries(geometry), new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: .74
  }))
  parent.add(combined)
  return combined
}

const halo = document.createElement('canvas')
halo.width = halo.height = 128
const ctx = halo.getContext('2d')
const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
gradient.addColorStop(0, '#fff')
gradient.addColorStop(.14, '#ffffff8a')
gradient.addColorStop(.45, '#ffffff24')
gradient.addColorStop(1, '#ffffff00')
ctx.fillStyle = gradient
ctx.fillRect(0, 0, 128, 128)
const texture = new THREE.CanvasTexture(halo)

export function lamp(parent, color, x, y, z, size) {
  const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 1), new THREE.MeshBasicMaterial({ color }))
  bulb.material.color.multiplyScalar(3)
  bulb.position.set(x, y, z)
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    color, map: texture, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending
  }))
  glow.scale.setScalar(17 * size)
  glow.material.opacity = .94
  glow.material.color.multiplyScalar(1.8)
  bulb.add(glow)
  parent.add(bulb)
  return bulb
}

export function buildSub() {
  const boat = new THREE.Group()
  oval(boat, yellow, 0, 0, 0, 1.18, 1.15, 2.48, 16)
  oval(boat, brass, 0, -.48, 0, 1.07, .78, 2.16)
  for (const z of [-1.19, 1.18]) {
    cylinder(boat, steel, 0, 0, z, 1.055, .19, 16).rotation.x = Math.PI / 2
    for (let i = 0; i < 14; i++) {
      const angle = i * Math.PI / 7
      oval(boat, rim, Math.cos(angle) * 1.06, Math.sin(angle) * 1.06, z, .046, .046, .046, 6)
    }
  }
  cylinder(boat, yellow, 0, 1.14, .16, .64, .76)
  cylinder(boat, steel, 0, 1.51, .16, .7, .13)
  cylinder(boat, yellow, 0, 1.6, .16, .5, .09)
  cylinder(boat, steel, .16, 1.94, .15, .078, .63)
  cylinder(boat, steel, .16, 2.24, .02, .093, .33).rotation.x = Math.PI / 2
  cylinder(boat, black, -.4, 1.97, .41, .034, 1.12)
  for (const side of [-1, 1]) {
    for (const z of [-.54, .48]) {
      cylinder(boat, steel, side * 1.1, .19, z, .345, .2, 12).rotation.z = Math.PI / 2
      cylinder(boat, rim, side * 1.2, .19, z, .276, .06, 12).rotation.z = Math.PI / 2
    }
    oval(boat, steel, side * .93, -.62, .15, .25, .25, 1.8)
    cylinder(boat, yellow, side * .93, -.62, .15, .262, 2.53).rotation.x = Math.PI / 2
    for (const z of [-.97, .97]) {
      box(boat, steel, side * .75, -1.09, z, .105, .73, .12)
      cylinder(boat, steel, side * .57, 1.05, z * .89, .039, .5, 6)
    }
    cylinder(boat, rim, side * .57, 1.3, 0, .04, 1.85, 6).rotation.x = Math.PI / 2
    box(boat, steel, side * .75, -1.42, 0, .16, .13, 3.26)
    box(boat, steel, side * .75, -1.34, -1.7, .16, .13, .32).rotation.x = .6
    box(boat, brass, side * .81, 0, 1.98, 1.1, .12, .55)
    cylinder(boat, steel, side * .62, -.24, -2.06, .234, .53).rotation.x = Math.PI / 2
  }
  cylinder(boat, steel, 0, .12, -2.12, .78, .25, 16).rotation.x = Math.PI / 2
  box(boat, yellow, 0, .53, 2.12, .15, 1.21, .62)
  box(boat, steel, 0, 1.08, 2.12, .16, .14, .62)
  cylinder(boat, steel, 0, 0, 2.37, .35, .8).rotation.x = Math.PI / 2
  part(boat, new THREE.TorusGeometry(.89, .085, 6, 16), steel, 0, 0, 2.72)
  bake(boat)
  const screw = new THREE.Group()
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI * i / 2
    const blade = oval(screw, brass, Math.sin(angle) * .4, Math.cos(angle) * .4, 0, .18, .42, .065, 7)
    blade.rotation.set(0, .45, -angle, 'ZXY')
  }
  oval(screw, yellow, 0, 0, .07, .19, .19, .19)
  bake(screw)
  screw.position.z = 2.74
  boat.add(screw)
  const beacon = lamp(boat, 0xff4323, -.4, 2.52, .41, .097)
  const headlights = []
  for (const side of [-1, 1]) {
    for (const z of [-.54, .48]) {
      const glass = lamp(boat, 0xffc55a, side * 1.24, .19, z, .235)
      glass.scale.x = .37
      glass.children[0].material.opacity = .32
    }
    headlights.push(lamp(boat, 0xfff3bc, side * .62, -.24, -2.32, .174))
  }
  const window = oval(boat, 0x194558, 0, .12, -2.23, .665, .665, .38)
  window.material.emissive.setHex(0x174355)
  return { boat, screw, beacon, headlights }
}

export function buildBuoy() {
  const buoy = new THREE.Group()
  for (const [height, color, radius, length] of [
    [0, 0xd53a20, .93, 2.3], [.4, 0xffeccb, .95, .52], [-1, steel, 1, .24],
    [1, steel, 1, .2], [1.35, brass, .41, .55], [1.67, black, .46, .15]
  ]) cylinder(buoy, color, 0, height, 0, radius, length)
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4
    cylinder(buoy, steel, Math.cos(angle) * .97, 0, Math.sin(angle) * .97, .043, 2.1)
  }
  bake(buoy)
  lamp(buoy, 0xff572c, 0, 1.87, 0, .25)
  return buoy
}

// Salvage is built around a common steel lifting frame. The origin is at
// the center of the skids so the assembly can rest on a sloping bottom.
export function buildSalvage(variant) {
  const frame = new THREE.Group()
  const rust = 0x894933
  const zinc = 0x818f84
  const enamel = 0xa14e32
  const pipe = (color, x, y, z, radius, length) => {
    const mesh = cylinder(frame, color, x, y, z, radius, length, 14)
    mesh.rotation.z = Math.PI / 2
    return mesh
  }
  for (const s of [-1, 1]) {
    box(frame, steel, 0, .08, s * .58, 2.18, .16, .18)
    box(frame, rust, s * .89, .17, 0, .13, .12, 1.47)
  }

  if (variant === 0) {
    // Pressure bottles, with retaining straps, valves and protective caps.
    for (const s of [-1, 1]) {
      const z = s * .37
      pipe(s < 0 ? 0x476563 : enamel, -.08, .6, z, .344, 1.44)
      for (const end of [-1, 1]) {
        oval(frame, zinc, -.08 + end * .72, .6, z, .215, .341, .341)
        pipe(steel, -.08 + end * .51, .6, z, .368, .105)
      }
      pipe(0xc6bca0, .24, .6, z, .349, .132)
      pipe(steel, .93, .6, z, .082, .24)
      cylinder(frame, rust, .97, .72, z, .055, .18)
      cylinder(frame, zinc, .97, .825, z, .108, .042)
    }
  } else if (variant === 1) {
    // A length of armored cable wound on a flanged drum.
    for (let i = -6; i <= 6; i++) pipe(i % 2 ? steel : black, i * .105, .86, 0, .54, .097)
    for (const s of [-1, 1]) {
      pipe(rust, s * .73, .86, 0, .694, .09)
      pipe(steel, s * .79, .86, 0, .22, .14)
      for (let j = 0; j < 6; j++) {
        const a = j * Math.PI / 3
        pipe(black, s * .78, .86 + .44 * Math.cos(a), .44 * Math.sin(a), .109, .025)
      }
      box(frame, zinc, s * .95, .54, 0, .1, .92, .17)
      pipe(steel, s * .93, .86, 0, .093, .34)
    }
  } else {
    // Sealed instrument case, with ribs, a gasket and recessed latches.
    box(frame, 0x486664, 0, .62, 0, 1.85, .91, 1.27)
    box(frame, black, 0, 1, 0, 1.94, .09, 1.33)
    box(frame, 0x708074, 0, 1.115, 0, 1.93, .16, 1.32)
    for (const s of [-1, 1]) {
      for (const x of [-.71, -.31, .31, .71]) {
        box(frame, steel, x, .58, s * .64, .083, .64, .078)
        box(frame, zinc, x, .989, s * .69, .108, .19, .078)
      }
    }
  }

  const height = [1.06, 1.68, 1.3][variant]
  for (const s of [-1, 1]) {
    for (const end of [-1, 1]) {
      box(frame, steel, end * 1.02, height / 2, s * .717, .087, height, .093)
    }
    box(frame, zinc, 0, height, s * .717, 2.12, .08, .093)
    box(frame, steel, s * 1.02, height, 0, .085, .08, 1.47)
  }
  box(frame, steel, 0, height, 0, .13, .083, 1.44)
  part(frame, new THREE.TorusGeometry(.116, .032, 6, 12), zinc, 0, height + .104, 0)
  frame.userData.eye = height + .104
  const body = bake(frame)
  body.castShadow = body.receiveShadow = true
  return frame
}

export function buildWreck() {
  const ship = new THREE.Group()
  const rust = 0x803c28
  box(ship, steel, 0, .34, 0, 5, 4, 15)
  box(ship, rust, 0, 2.36, 0, 5.24, .33, 15.2)
  box(ship, 0x7a867a, 0, 3.55, 2, 4, 2.1, 4.5)
  box(ship, steel, 0, 4.65, 2, 4.4, .23, 4.9)
  cylinder(ship, rust, 0, 5, 3, .65, 3.5)
  cylinder(ship, steel, 0, 6.6, 3, .7, .38)
  cylinder(ship, steel, 0, 7, -4, .14, 10)
  box(ship, rust, 0, 10, -4, 6, .11, .13)
  for (const z of [-5.6, -2.2, 5.7]) {
    box(ship, black, 0, 2.56, z, 2.6, .12, 1.8)
    for (let x = -1; x <= 1; x += .34) box(ship, rust, x, 2.65, z, .08, .08, 1.9)
  }
  for (const side of [-1, 1]) {
    const stay = cylinder(ship, steel, side * 1.18, 6.78, -2.27, .042, 9.14, 5)
    stay.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-side*2.36, 8.3, -3.46).normalize())
    box(ship, rust, side * 2.1, 2.8, 3.4, .44, .65, .63)
    box(ship, black, side * 2, 4, 2, .06, .65, 3.7)
    for (let i = 0; i < 5; i++) box(ship, steel, side * 2.06, 4, .24 + .88*i, .09, .72, .08)
    for (let i = -7; i <= 7; i++) {
      cylinder(ship, steel, side * 2.45, 3, i, .048, 1.2, 5)
      cylinder(ship, black, side * 2.51, 1.4, i, .22, .06, 8).rotation.z = Math.PI / 2
    }
    box(ship, steel, side * 2.45, 3.55, 0, .09, .08, 14)
  }
  bake(ship)
  for (const side of [-1, 1]) {
    for (const z of [-6, -4, 1, 5]) lamp(ship, 0x42c8ae, side * 2.55, 1.43, z, .089)
  }
  lamp(ship, 0xff6430, 0, 12, -4, .105)
  ship.rotation.set(.14, 0, -.32)
  return ship
}
