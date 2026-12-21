import { rig } from './rig.js'
import { apparitions } from './apparitions.js'
import { campaign } from './campaign.js'
import * as THREE from 'three'
import { marineLife } from './wildlife.js'
import { reef } from './reef.js'
import { underwater, waterSurface } from './water.js'
import { shoals } from './shoal.js'
import { bounds, clamp, distance, floor, buoys, obstruction, randomStream, salvage, sub, target, wrecks } from './ocean.js'
import { buildBuoy, buildSalvage, buildSub, buildWreck, cylinder, lamp } from './models.js'

const canvas = document.querySelector('#sea')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false })
const scene = new THREE.Scene()
export const camera = new THREE.PerspectiveCamera(52, 1, .16, 76)
const random = randomStream(882)
const point = new THREE.Vector3()
const clock = { value: 0 }
const wave = { value: new THREE.Vector4(0, 0, 0, -100) }
const shadow = { value: new THREE.Vector4() }
const drawWater = underwater(renderer, camera, clock, wave, shadow)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
const sun = new THREE.DirectionalLight(0xfff4d4, 2.6)
sun.castShadow = true
sun.shadow.mapSize.set(1024, 1024)
Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 1, far: 105 })
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.normalBias = .06
sun.shadow.bias = -.00025
scene.add(sun.target)
const sky = new THREE.HemisphereLight(0xc7f6ff, 0x395474, 1.75)
scene.background = new THREE.Color(0x14607a)

scene.add(sky, sun)

let resolution = 1
let sampleTime = 0
let frames = 0

export function resize() {
  const aspect = innerWidth / innerHeight
  camera.aspect = aspect
  camera.fov = aspect < 1 ? 67 : 52
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, 1800 / innerWidth) * resolution)
  renderer.setSize(innerWidth, innerHeight, false)
}

// Only scale the 3D pass. The sonar and flight instruments retain full resolution.
function adjustResolution(dt) {
  if (dt <= 0) return
  sampleTime += dt
  frames++
  if (sampleTime < 2.5) return
  const fps = frames / sampleTime
  const next = fps < 26 ? Math.max(.65, resolution - .15)
    : fps > 54 ? Math.min(1, resolution + .1) : resolution
  if (next !== resolution) {
    resolution = next
    resize()
  }
  frames = 0
  sampleTime = 0
}

function place(model, location) {
  model.position.set(location.x, -location.y, location.z)
  scene.add(model)
  return model
}

const { boat, screw, beacon, headlights } = buildSub()
boat.traverse(child => {
  if (child.isMesh) child.castShadow = child.receiveShadow = true
})
scene.add(boat)
const cabin = new THREE.PointLight(0xffc981, 12, 6)
cabin.position.set(0, 3, 1)
boat.add(cabin)
const search = new THREE.SpotLight(0xffe0a1, 720, 32, .38, .73, 1.55)
search.position.set(0, -.27, -2.4)
search.target.position.set(0, -4.3, -18)
boat.add(search, search.target)
const flood = new THREE.PointLight(0x83eaff, 0, 18, 1.6)
flood.position.set(0, -1.5, -1)
boat.add(flood)
const signal = new THREE.PointLight(0xffa349, 0, 8)
scene.add(signal)
const tether = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, 1, 5), new THREE.MeshBasicMaterial({color: 0xc3bd97}))
const vertical = new THREE.Vector3(0, 1, 0)
scene.add(tether)
const focusRig = rig(scene, camera, boat, signal)
const stations = buoys.map(stop => {
  const buoy = place(buildBuoy(), stop)
  // The orange navigation lamp stays lit when the research relay shuts down.
  buoy.userData.relay = lamp(buoy,0x42ffe7,0,2.66,0,.155)
  const cableLength = floor(stop.x, stop.z)
  cylinder(scene, 0x20343b, stop.x, -cableLength / 2, stop.z, .063, cableLength)
  return buoy
})
const equipment = salvage.map((item, index) => {
  const { x, z } = item
  const model = buildSalvage(index % 3)
  const bottom = new THREE.Vector3(x, -floor(x, z) - .025, z)
  const slope = new THREE.Vector3(floor(x + 1, z) - floor(x - 1, z), 2,
    floor(x, z + 1) - floor(x, z - 1)).normalize()
  model.quaternion.setFromUnitVectors(vertical, slope)
  model.rotateY(.46 + index * 2.4)
  model.position.copy(bottom)
  scene.add(model)
  return { item, model, bottom, orientation: model.quaternion.clone() }
})

// Air trapped in the frames escapes in short, irregular streams.
const leaks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.044, 1),
  new THREE.MeshBasicMaterial({ color: 0xbfeaea, transparent: true, opacity: .56, depthWrite: false }),
  salvage.length * 9)
leaks.frustumCulled = false
scene.add(leaks)

function recoveries() {
  tether.visible = false
  let count = 0
  for (const { item, model, bottom, orientation } of equipment) {
    const age = sub.pickup?.item === item ? sub.time - sub.pickup.start : Infinity
    model.visible = !item.collected || age < 1.45
    if (!model.visible) continue
    model.position.copy(bottom)
    model.quaternion.copy(orientation)
    model.scale.setScalar(1)
    if (item.collected || sub.line?.target===item) {
      const t = item.collected ? .68+.32*THREE.MathUtils.smootherstep(age, 0, 1.45) : sub.line.progress*.68
      model.position.lerp(boat.position, t)
      model.position.y += Math.sin(t * Math.PI) * .65
      model.quaternion.slerp(boat.quaternion, t)
      if (!item.collected && sub.line.mode === 'lift') {
        const stroke = Math.sin((sub.line.progress * sub.line.steps % 1) * Math.PI)
        model.position.y += .11 * stroke
        model.rotateZ(.12 * stroke)
      }
      model.scale.setScalar(1 - .72 * THREE.MathUtils.smoothstep(t, .73, 1))
      if (!item.collected) {
        // Trapped air escapes from the frame on each stroke.
        const line = sub.line
        if (line.lifts) {
          const time = line.age + (line.mode === 'lift' ? 0 : .46)
          for (let i=0; i<9; i++) {
            const u = time - i*.035
            if (u < 0 || u > 1.25) continue
            dummy.position.copy(model.position)
            dummy.position.x += Math.sin(i * 7 + u) * .83
            dummy.position.z += Math.cos(i * 3 + u) * .68
            dummy.position.y += .75 + u * (2.3 + i * .15)
            dummy.scale.setScalar((1.3 - u) * (.6 + .5 * (i % 3)))
            dummy.updateMatrix()
            leaks.setMatrixAt(count++, dummy.matrix)
          }
        }
        continue
      }
      tether.visible = true
      tether.position.lerpVectors(model.position, boat.position, .5)
      point.subVectors(boat.position, model.position)
      tether.scale.y = point.length()
      tether.quaternion.setFromUnitVectors(vertical, point.normalize())
      continue
    }
    if (distance(sub, item) > 52) continue
    for (let i = 0; i < 9; i++) {
      const elapsed = (sub.time + Math.abs(item.z) + i * .17) % 6.4
      if (elapsed >= 3.6) continue
      const drift = .045 + elapsed * .054
      dummy.position.set(item.x + .3 + drift * Math.sin(i + elapsed * 3.1),
        -item.y + .55 + elapsed * (1.19 + .19 * Math.sin(i * 6.9)),
        item.z + drift * Math.cos(i * 2.1 + elapsed * 4.7))
      dummy.scale.setScalar((1 + .42 * Math.cos(i * 2)) * Math.min(1, 3.6 - elapsed))
      dummy.updateMatrix()
      leaks.setMatrixAt(count++, dummy.matrix)
    }
  }
  leaks.count = count
  leaks.instanceMatrix.needsUpdate = true
}

for (const wreck of wrecks) {
  const ship = place(buildWreck(), wreck)
  ship.children[0].castShadow = ship.children[0].receiveShadow = true
}

function seaBed(startX, startZ) {
  const { cell, maxX, maxZ } = bounds
  const width = Math.min(maxX - startX, 48)
  const depth = Math.min(maxZ - startZ, 48)
  const grid = new THREE.PlaneGeometry(width, depth, width / cell, depth / cell)
  grid.rotateX(-Math.PI / 2)
  grid.translate(startX + width / 2, 0, startZ + depth / 2)
  const { position, normal } = grid.attributes
  const n = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const z = position.getZ(i)
    position.setY(i, -floor(x, z))
    // Sample beyond each tile so both sides of a seam have the same slope.
    n.set(floor(x + cell, z) - floor(x - cell, z), 2 * cell,
      floor(x, z + cell) - floor(x, z - cell)).normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
  }
  const mesh = new THREE.Mesh(grid, sand)
  mesh.receiveShadow = true
  scene.add(mesh)
}

const sand = new THREE.MeshLambertMaterial()
sand.onBeforeCompile = shader => {
  shader.uniforms.clock = clock
  const varying = 'varying vec3 seabed; varying float slope;\n'
  shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n seabed = position; slope = normal.y;')
  shader.fragmentShader = varying + 'uniform float clock;\n' +
    shader.fragmentShader.replace('#include <color_fragment>', `
      vec2 p = seabed.xz + seabed.y * vec2(.36, .61);
      float drift = sin(.48 * p.y + sin(.37 * p.x)) + .42 * sin(1.32 * p.x - .56 * p.y);
      float bank = smoothstep(.68, .97, slope + drift * .07);
      vec3 shale = vec3(.016,.047,.074);
      vec3 sand = vec3(.114,.201,.166);
      float ridges = sin(10. * p.x + 2.6 * sin(p.y * 1.13) + 5. * drift);
      float detail = 1. - smoothstep(.09, .42, length(fwidth(p)));
      float sediment = 1. + drift * .094 + ridges * detail * bank * .066;
      diffuseColor.rgb = mix(shale, sand, bank) * sediment * clamp(1.24 + seabed.y * .011,.43,1.);
      float ripple = sin(1.6*p.x + sin(p.y*2. + clock*.59) + clock*.65)
                   + sin(1.52*p.y + sin(p.x + clock*.43) - clock*.47);
      diffuseColor.rgb *= 1. + exp(-abs(ripple)*6.) * 1.24 * exp(seabed.y*.05);
    `)
}
for (let x = bounds.minX; x < bounds.maxX; x += 48) {
  for (let z = bounds.minZ; z < bounds.maxZ; z += 48) seaBed(x, z)
}
reef(scene, clock)

const { surface, disturb } = waterSurface(clock)
scene.add(surface)
const specks = new THREE.BufferGeometry()
const dust = new Float32Array(2100 * 3)
for (let i = 0; i < dust.length; i++) dust[i] = random() * 60 - 30
specks.setAttribute('position', new THREE.BufferAttribute(dust, 3))
const plankton = new THREE.Points(specks, new THREE.PointsMaterial({
  color: 0xc2efe7, opacity: .54, size: .047, transparent: true, depthWrite: false
}))
scene.add(plankton)

// Small organisms flare as the propeller wash and sonar front pass them.
const planktonColor = new Float32Array(dust.length)
specks.setAttribute('color', new THREE.BufferAttribute(planktonColor, 3))
plankton.material.vertexColors = true
plankton.material.blending = THREE.AdditiveBlending
plankton.material.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    float radius = length(gl_PointCoord - vec2(.5));
    diffuseColor.a *= 1. - smoothstep(.12, .5, radius);
  `)
}
const flare = new Float32Array(dust.length / 3)
const stern = new THREE.Vector3()

const swim = shoals(scene, clock, disturb)
const dummy = new THREE.Object3D()
const encounter = marineLife(scene, clock)
const haunt = apparitions(scene,camera,shadow)

const bubbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1),
  new THREE.MeshBasicMaterial({ color: 0xb1f6ff, transparent: true, opacity: .37, depthWrite: false }), 56)
bubbles.frustumCulled = false
scene.add(bubbles)
const trails = Array.from({ length: bubbles.count }, () => ({ pos: new THREE.Vector3(), age: 5 }))
let bubbleIndex = 0
let bubbleTime = 0

function wildlife(dt) {
  const t = sub.time
  swim(t, dt, camera)
  encounter(t,dt)
  focusRig(equipment)
  haunt(t)
  boat.localToWorld(stern.set(0, 0, 3))
  const falloff = Math.exp(-dt * 1.4)
  const deep = clamp((sub.y - 22) / 42, 0, 1)
  for (let i = 0; i < dust.length; i += 3) {
    dust[i] += dt * .18
    dust[i + 1] += dt * .14
    for (let j = 0; j < 3; j++) {
      const offset = dust[i + j] - boat.position.getComponent(j)
      dust[i + j] -= Math.floor((offset + 30) / 60) * 60
    }
    const x = dust[i], y = dust[i + 1], z = dust[i + 2]
    const wake = Math.max(0, 1 - Math.hypot(x-stern.x, y-stern.y, z-stern.z) / 5) * sub.thrust
    const front = wave.value
    const gap = Math.abs(Math.hypot(x-front.x, y-front.y, z-front.z) - front.w)
    const value = Math.max(flare[i/3] * falloff, wake, Math.max(0, 1 - gap / 3))
    flare[i/3] = value
    planktonColor[i] = .42
    planktonColor[i+1] = .61 + value * 4
    planktonColor[i+2] = .66 + value * (3 + deep * 6)
  }
  specks.attributes.color.needsUpdate = true
  specks.attributes.position.needsUpdate = true
  plankton.frustumCulled = false
  bubbleTime -= dt
  if (bubbleTime <= 0) {
    bubbleTime = .18 / (1 + sub.thrust * 5)
    const bubble = trails[bubbleIndex++ % trails.length]
    bubble.pos.set(random() - .5, random() * .6, 2.96)
    boat.localToWorld(bubble.pos)
    bubble.age = 0
  }
  trails.forEach((bubble, i) => {
    bubble.age += dt
    bubble.pos.y += dt * (bubble.age + .32)
    bubble.pos.x += dt * Math.sin(t * 3 + i) * .39
    dummy.position.copy(bubble.pos)
    dummy.scale.setScalar(Math.max(0, 1 - bubble.age / 2) * (.055 + .039 * Math.sin(i)))
    dummy.updateMatrix()
    bubbles.setMatrixAt(i, dummy.matrix)
  })
  bubbles.instanceMatrix.needsUpdate = true
  bubbles.material.color.setRGB(.38, .78 + deep * .72, 1 + deep * 1.6)
}

let azimuth = .97
let elevation = .33
let orbitUntil = 0
let liftSlope = .33
export function orbit(dx, dy) {
  azimuth += dx * .008
  elevation = clamp(elevation + dy * .006, -.3, 1.15)
  orbitUntil = sub.time + 3
}

function follow(dt, drag) {
  if(sub.ending?.branch==='off' && sub.ending.age<9){
    const age=sub.ending.age
    const b=buoys[3-Math.floor(age/3)]
    const yaw=.32*(age%3)+.2
    const span=10+age%3
    camera.position.set(b.x+span*Math.cos(yaw),-b.y+2,b.z+span*Math.sin(yaw))
    camera.lookAt(b.x,-b.y+.12,b.z)
    camera.updateMatrixWorld()
    return
  }
  if(sub.ending)azimuth*=Math.exp(-dt*3)
  if (sub.thrust > .03 && !drag?.orbit && sub.time > orbitUntil) {
    azimuth *= Math.exp(-dt * 1.68)
    const tilt = THREE.MathUtils.smoothstep(sub.y, 4, 11)
    elevation += (.09 + .29 * tilt - elevation) * (1 - Math.exp(-dt * 3))
  }
  const yaw = azimuth - sub.heading + .085 * sub.turn
  const length = camera.aspect < 1 ? 15.5 : 13.2
  const dx = Math.sin(yaw) * Math.cos(elevation)
  const dz = Math.cos(yaw) * Math.cos(elevation)
  const dy = Math.sin(elevation)
  // Lift the camera when backing up against a wall.
  let slope = dy
  for (let r = 2; r <= length + .5; r += .5) {
    slope = Math.max(slope, (sub.y - obstruction(sub.x + dx * r, sub.z + dz * r) + 1) / r)
  }
  liftSlope = Math.max(slope, liftSlope + (slope - liftSlope) * (1 - Math.exp(-dt * 3)))
  slope = liftSlope
  let reach = Math.min(length, 16 / Math.max(slope, .01))
  const lift = Math.min(sub.y - .55, slope * reach)
  // Near the surface there may be no space above the ridge. Pull forward instead.
  for (let r = 2; r <= reach; r += .4) {
    const depth = sub.y - lift * r / reach
    if (depth + .5 >= obstruction(sub.x + dx * r, sub.z + dz * r)) {
      reach = r - .4
      break
    }
  }
  camera.position.set(sub.x + dx * reach, -sub.y + lift, sub.z + dz * reach)
  camera.position.x += sub.shake * Math.sin(sub.time * 73)
  camera.lookAt(sub.x + Math.sin(sub.heading) * 1.65, -sub.y + 1.15, sub.z - Math.cos(sub.heading) * 1.65)
  camera.updateMatrixWorld()
}

const marker = document.querySelector('#marker')
function contact() {
  marker.hidden = true
  const item = target()
  const d = distance(item, sub)
  if (!item.name || d < 5 || d > 68 || sub.ending || sub.line) return
  point.set(item.x, -item.y + 1.6, item.z).project(camera)
  if (point.z > 1 || point.z < -1 || Math.abs(point.x) > .87 || Math.abs(point.y) > .77) return
  marker.hidden = false
  marker.style.left = (point.x + 1) * 50 + '%'
  marker.style.top = (1 - point.y) * 50 + '%'
  marker.style.color = '#ff9a70'
  marker.textContent = item.name
}

export function render(dt, drag) {
  adjustResolution(dt)
  clock.value = sub.time
  const cut=sub.ending?.branch==='off' && sub.ending.age<9
  const view=cut?buoys[3-Math.floor(sub.ending.age/3)]:sub
  boat.visible=!cut
  const depth = clamp((view.y - 9) / 69, 0, 1)
  scene.background.setHex(0x011324)
  sun.position.set(view.x - 27, 50 - view.y, view.z - 18)
  sun.target.position.set(view.x, -view.y, view.z)
  sun.intensity = 3.7 * (1 - depth)
  sun.shadow.autoUpdate = depth < 1
  sky.intensity = 1.45 - depth * 1.28
  cabin.intensity = 16 + depth * 21
  flood.intensity = sub.light ? 9 + 41 * depth : 0
  const goal = target()
  signal.color.set(0xffa349)
  signal.position.set(goal.x, 1.8 - goal.y, goal.z)
  signal.intensity = goal.name ? 20 + 6 * Math.sin(sub.time * 3.3) : 0
  const aimAt=sub.line?.target||sub.focus||goal
  const aim = clamp((aimAt.y - sub.y) / Math.max(5, distance(aimAt, sub)), -.38, .68)
  search.target.position.y += (-3.4 - aim * 10 - search.target.position.y) * (1 - Math.exp(-dt * 2.7))
  boat.position.set(sub.x, -sub.y + Math.sin(sub.time * 1.5) * .09, sub.z)
  boat.rotation.set(sub.pitch, -sub.heading, -sub.turn * .105, 'YXZ')
  screw.rotation.z += dt * (1.5 + sub.thrust * 23)
  beacon.children[0].material.opacity = .55 + .42 * Math.sin(sub.time * 4)
  search.intensity = sub.light && !cut ? 720 : 0
  for (const lamp of headlights) lamp.visible = sub.light
  stations.forEach((station, i) => {
    const silent=sub.ending?.branch==='off' && sub.ending.age>(3-i)*3+1.45
    const relay=station.userData.relay
    relay.visible=campaign.active.includes(i-1)&&!silent
    relay.scale.setScalar(1+.34*Math.cos(sub.time*4))
    station.position.y = -buoys[i].y + Math.sin(sub.time * 1.2) * .24
  })
  recoveries()
  if (sub.pulse) {
    const { x, y, z, start } = sub.pulse
    wave.value.set(x, -y, z, (sub.time - start) * 35)
  } else wave.value.w = -100
  if(sub.reply || sub.ending){
    const t=sub.ending?.age??sub.time-sub.reply.start
    const send=sub.ending?.branch==='send'
    const off=sub.ending?.branch==='off'
    wave.value.set(sub.x,-sub.y,sub.z,off?-1:((t+1.1)%3)*23)
    if(send) {
      flood.intensity=80+150*Math.sin(t*1.24)**2
      sky.intensity=.5+.7*Math.cos(t*2)
    }
    if(cut){
      signal.position.set(view.x,-view.y+2.66,view.z)
      signal.color.set(0x47ffdb)
      signal.intensity=65*(1-THREE.MathUtils.smoothstep(t%3,1.1,1.65))
    }
  }
  follow(dt, drag)
  wildlife(dt)
  contact()
  drawWater(scene, search)
}
