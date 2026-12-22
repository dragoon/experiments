import * as THREE from 'three'
import { creature, mix, oval, point, glint } from './creature.js'
import { randomStream } from './ocean.js'

const { sin, cos, PI, sqrt, abs } = Math
const { smoothstep: smooth } = THREE.MathUtils
const tau = PI * 2,
  ink = 0x030c17,
  slate = 0x17374a,
  ice = 0x85c5c6
const sides = [-1, 1]

// A school of fork-tailed silver fish orbits a single parasitic rosette.
// Facing tangentially keeps the current readable even against sunlit water.
export function falseSchool(root) {
  const random = randomStream(86)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        -0.56, 0.19, 0, -0.46, 0, 0, -0.56, -0.19, 0, -0.27, 0, 0, 0.12, 0.14, 0, 0.48, 0, 0, 0.1, -0.12, 0,
        0.07, 0, 0.095, 0.07, 0, -0.095
      ],
      3
    )
  )
  geo.setIndex([0, 1, 3, 1, 2, 3, 3, 7, 4, 4, 7, 5, 5, 7, 6, 6, 7, 3, 3, 4, 8, 4, 5, 8, 5, 6, 8, 6, 3, 8])
  geo.computeVertexNormals()
  const school = new THREE.InstancedMesh(
    geo,
    new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: 0x09212a }),
    420
  )
  school.frustumCulled = false
  const dummy = new THREE.Object3D()
  const fish = Array.from({ length: school.count }, (_, i) => {
    school.setColorAt(i, mix(0x12405b, 0xb9f7ef, random() ** 2))
    return { angle: tau * random(), lane: random(), depth: random(), phase: random() * tau }
  })
  root.add(school)
  const core = new THREE.Group()
  root.add(core)
  const { hide, fins, pose, build } = creature(
    core,
    `
  float r=length(position.xy);
  transformed.xy*=1.+.036*sin(beat*4.+r*2.);
  transformed.z+=.26*smoothstep(1.,4.,r)*sin(beat*2.+position.x*1.5+position.y);
 `
  )
  const polar = (r, a, z) => point(cos(a) * r, sin(a) * r, z)
  const rim = (a, s) => 0.42 + 1.14 * s + 0.12 * cos(9 * a)
  hide.grid(
    24,
    72,
    (u, w, s) => polar(rim(w * tau, s) * (1 - u ** 2), w * tau, 1.34 - 4 * u),
    (u) => mix(0x622a36, ink, sqrt(u)),
    4
  )
  hide.grid(
    28,
    72,
    (u, w, s) => polar((rim(w * tau, s) + 1.12 * sin(PI * u)) * (1 - u ** 3), w * tau, 1.34 - 5.3 * u),
    (u) => mix(0x395569, ink, sqrt(u))
  )
  for (let i = 0; i < 9; i++) {
    const a = (tau * i) / 9
    const blade = (u, w, s) =>
      polar(
        rim(a, s) + u * (2.15 + 0.72 * s - 0.95 * (w - 0.5) ** 2),
        a + 0.71 * u + 0.55 * (w - 0.5) * (1 - u ** 3),
        1.29 + u * (s - 0.65) - 2.4 * u * u - 0.61 * sin(PI * w)
      )
    fins.grid(18, 16, blade, (u, w) => mix(slate, ice, 0.45 * u))
    hide.spine(
      (u, s) => blade(u, 0, s),
      (u) => 0.105 * (1 - u),
      (u) => mix(ink, ice, u)
    )
    for (let j = 0; j < 11; j++) {
      const b = a + (tau * j) / 99
      const size = random() * 0.36 + 0.26
      hide.spine(
        (u, s) =>
          polar(rim(b, s) * (1 - size * u), b + 0.17 * u * u, 1.28 + 0.19 * sin(PI * u) - u * u * 0.31),
        (u) => 0.059 * (1 - u),
        (u) => mix(0x273545, 0x7a9f98, u),
        2,
        6
      )
    }
  }
  build()
  root.position.y = 1.7
  let lastGape = 0
  return (t, e) => {
    const age = e.age - e.phaseAt
    const gather = smooth(e.age, 0.68, 2.7) * (e.resolved ? 1 - smooth(age, 0, 0.84) : 1)
    if (!e.resolved) lastGape = e.phase === 'wind' ? smooth(age, 0, 1.25) : e.phase === 'strike' ? 1 : 0
    const gape = lastGape * gather
    core.scale.setScalar(0.001 + 1.19 * gather)
    core.rotation.z = t * 0.46
    pose(t, gape)
    fish.forEach(({ angle, lane, depth, phase }, i) => {
      const a = angle + t * (0.75 + 0.4 * lane) + gather * 1.36
      const r = 2.48 + gape * 0.42 + 2.9 * lane + 0.33 * sin(phase + t * 4)
      const scatter = (1 - gather) * (e.resolved ? 12 : 5)
      dummy.position.set(
        r * cos(a) + scatter * sin(phase),
        r * sin(a) * 0.81 + scatter * 0.64 * cos(phase),
        1.72 - 5 * depth + sin(2 * a + lane) + scatter * sin(phase * 3)
      )
      dummy.rotation.set(
        0.42 * sin(t * 7 + phase),
        0.46 * cos(t * 6 + phase),
        a + PI / 2 + 0.18 * sin(phase + t * 4) - 2 * (1 - gather),
        'ZXY'
      )
      dummy.scale.setScalar(0.44 + 0.4 * depth)
      dummy.updateMatrix()
      school.setMatrixAt(i, dummy.matrix)
    })
    school.instanceMatrix.needsUpdate = true
  }
}

// The pilot only sees the underside. The raised leading edges and gill combs
// precede the trailing filaments by several metres.
export function passenger(root) {
  const { hide, fins, build, pose } = creature(
    root,
    `
  float d=max(0.,abs(position.x)-2.1);
  transformed.y+=.19*d*sin(beat*1.59-.34*d+.21*position.z);
  float tail=max(0.,-position.z-3.);
  transformed.x+=tail*.11*sin(beat*2.-tail*.55);
  transformed.y+=tail*.067*cos(beat*1.3-tail*.67);
 `
  )
  oval(
    hide,
    point(0, 0, -0.8),
    2.64,
    1.03,
    5.78,
    (u, w) => mix(ink, slate, 0.39 + 0.21 * sin(w * tau * 8)),
    0,
    28
  )
  // Recessed ventral slit beneath the blunt leading edge.
  const slot = (u, w) => {
    const x = u * 2 - 1
    return point(1.72 * x, -0.07 - 0.37 * x * x - w * 0.34 * (1 - x * x), 5.15 - 1.33 * x * x - 0.12 * w)
  }
  hide.grid(42, 8, slot, ink, 4)
  for (let i = 0; i < 43; i++) {
    const x = (i + 0.5) / 43
    hide.spine(
      (u) => slot(x, u * (0.48 + 0.37 * sin(i * 1.74) ** 2)).add(point(0, 0, 0.029)),
      (u) => 0.028 * (1 - u),
      0x375f65,
      2,
      4
    )
  }
  for (const side of sides) {
    hide.spine(
      (u) => slot(u, side === 1 ? 0 : 1),
      (u) => 0.096 * sin(PI * u),
      slate
    )
    for (let i = 0; i < 3; i++) {
      const p = point(side * (1.33 + 0.23 * i), 0.023, 4.29 - 0.36 * i)
      oval(hide, p, 0.264, 0.135, 0.22, ink, 0, 7)
      glint(root, p.clone().add(point(side * 0.16, 0, 0.187)), 0.061 - i * 0.011, 0x76e5d3)
    }
    function sail(u, w) {
      const chord = (1 - u ** 1.45) * (6.5 + 1.4 * cos(u * 7))
      return point(side * (1 + 11.4 * u), 0.21 - 0.82 * sin(PI * w) * (1 - u), 3.5 - 5 * u - w * chord)
    }
    hide.grid(54, 36, sail, (u, w) => mix(ink, slate, 0.28 + 0.19 * cos(68 * u + 2 * w)))
    hide.spine(
      (u) => sail(u, 0),
      (u) => 0.49 * (1 - u) ** 0.74,
      0x0d202d
    )
    fins.grid(
      26,
      66,
      (u, w) =>
        sail(w, 1).add(point(side * u * w, -0.18 * u, -u * (1 - w) * (3.7 + 0.44 * cos(11 * tau * w)))),
      slate
    )
    for (let i = 0; i < 15; i++)
      hide.spine(
        (u) => {
          const d = (i + 0.35) / 16
          return sail(d, u).add(point(0, -0.08, -0.42 * u * u))
        },
        (u) => 0.092 * (1 - u),
        0x143648
      )
    hide.spine(
      (u) =>
        point(side * (1.65 + 1.06 * sin(u * PI)), 0.06 - 0.89 * sin(u * PI) + 0.98 * u ** 3, 2.26 + 4.54 * u),
      (u) => 0.61 * (1 - u) ** 0.81,
      slate
    )
    for (let i = 0; i < 7; i++) {
      const j = i / 7
      hide.spine(
        (u) =>
          point(
            side * (0.24 + 1.65 * u),
            -0.94 + 0.41 * u * u + 0.14 * j,
            2.11 - 3.56 * j - 0.44 * sin(PI * u)
          ),
        (u) => 0.103 * sin(PI * u),
        (u) => mix(ink, 0x418c98, sin(u * PI)),
        2
      )
    }
    for (let i = 0; i < 4; i++)
      glint(root, point(side * (1.48 + i * 0.19), -0.61, 2.66 - i * 0.41), 0.054 - i * 0.007, 0x59eacc)
  }
  for (let i = -2; i <= 2; i++)
    hide.spine(
      (u) => point(i * (0.45 + 0.62 * u), -0.18 - 0.45 * u, -3 - u * (15 - 2.8 * Math.abs(i))),
      (u) => (i === 0 ? 0.52 : 0.22) * (1 - u) ** 1.45,
      (u) => mix(ink, 0x498994, u)
    )
  build()
  return (t) => pose(t, 0.52)
}

// Five drifters share their shell geometry. An amber organ behind a
// hinged cage of ribs shines through the gaps as each animal chimes.
export function lanterns(root) {
  const shell = new THREE.Group()
  const { hide, fins, build, pose } = creature(
    shell,
    `
   float tip=max(0.,-position.y-.95);
   transformed.x+=tip*.17*sin(beat*2.4+position.x-.92*tip);
   transformed.z+=tip*.14*cos(beat*1.7+position.z-tip*.85);
   float vane=abs(position.x)*smoothstep(.62,1.9,abs(position.x));
   transformed.z+=.24*vane*sin(beat*4.-1.8*vane);
 `
  )
  const bronze = 0x794039,
    dusk = 0x20172b
  // Armoured crest and segmented, curling abdomen.
  const back = (u, w) => {
    const r = sin(u * PI) ** 0.62 * (0.79 - 0.5 * u)
    return point(r * cos(tau * w), 0.64 + 1.94 * u, r * sin(tau * w) - u * u * 1.2)
  }
  hide.grid(28, 42, back, (u, w) => mix(dusk, bronze, 0.35 + 0.29 * cos(w * tau * 7 + 3 * u)))
  const tail = (u) => point(0, -0.84 - u * 2.4 + 0.49 * u ** 4, -0.13 - 1.4 * sin(PI * u) + u * 0.56)
  hide.spine(tail, (u) => 0.29 * (1 - u) ** 0.76, dusk)
  for (let i = 0; i < 10; i++) {
    const u = i / 10,
      r = 0.31 * (1 - u) ** 0.81
    oval(
      hide,
      tail(u),
      r,
      r * 1.26,
      r * 1.13,
      (v, w) => mix(dusk, 0xa34e35, 0.31 + 0.21 * cos(6 * tau * w) + 0.28 * v),
      0,
      6
    )
  }
  for (let j = 0; j < 10; j++) {
    const a = (tau * j) / 10
    hide.spine(
      (u, s) => {
        const r = (0.74 + 0.26 * s) * sin(PI * u) ** 0.78
        return point(r * cos(a + 0.82 * u), 0.99 - 1.96 * u, r * sin(a + 0.82 * u))
      },
      (u) => 0.042 + 0.099 * abs(2 * u - 1),
      (u) => mix(0x331929, 0xa04a23, sin(PI * u)),
      0,
      21
    )
  }
  for (const side of sides) {
    // A pair of swept feelers and two raptorial forelegs.
    hide.spine(
      (u, s) => point(side * (0.19 + u * (0.45 + 1.13 * s)), 1.23 + 2.44 * sin(u * 2.34), u * 1.45),
      (u) => 0.064 * (1 - u),
      (u) => mix(dusk, 0xeaa976, u),
      2
    )
    for (let i = 0; i < 2; i++) {
      const claw = (u, s) =>
        point(
          side * (0.23 + (1.24 - 0.28 * i) * sin(PI * u * 0.91) * (0.51 + 0.49 * s)),
          0.89 - u * (3.16 - 0.74 * i) + 0.43 * sin(u * tau),
          0.71 * u + 0.74 * u * u - 0.77 * i
        )
      hide.spine(
        claw,
        (u) => 0.146 * (1 - u) ** 0.82,
        (u) => mix(dusk, 0xc77949, u * u)
      )
      for (let j = 0; j < 6; j++)
        hide.spine(
          (u, s) => claw(0.53 + j * 0.061, s).add(point(-side * 0.21 * u, 0.14 * u, 0.04 * u)),
          (u) => 0.052 * (1 - u),
          bronze,
          0,
          4
        )
    }
    // Thin swept swimming vanes fold backwards when the school dives.
    const fan = (u, w, s) =>
      point(
        side * (0.24 + u * (0.74 + 1.38 * s) * (1 - 0.69 * w + 0.14 * sin(w * tau * 4))),
        1.2 - 0.72 * w + u * (1.47 - 2.15 * w) + 0.81 * sin(PI * u) * (1 - w),
        -0.17 - u * u * 1.52 - 0.33 * w
      )
    fins.grid(18, 33, fan, 0x714354)
    for (let i = 0; i < 9; i++)
      hide.spine(
        (u, s) => fan(u, i / 8, s),
        (u) => 0.083 * (1 - u),
        (u) => mix(dusk, 0xdb8650, u * u),
        0,
        16
      )
    for (let i = 0; i < 3; i++)
      hide.spine(
        (u, s) => tail(0.87).add(point(side * u * (0.13 + i * 0.22), -u * (1.16 + 0.51 * i), u * 0.95)),
        (u) => 0.053 * (1 - u),
        (u) => mix(bronze, 0xe79058, u),
        2
      )
  }
  build()
  const brood = Array.from({ length: 5 }, (_, i) => {
    const animal = shell.clone()
    const light = glint(animal, point(0, 0, 0), 0.43, 0xff6218)
    // Yellow core and a translucent edge that catches the light between the ribs.
    light.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
       #include <color_fragment>
       float r=length(localPoint.xy);
       diffuseColor.rgb=mix(vec3(6.,2.9,.39),vec3(1.9,.16,.013),smoothstep(.15,.99,r));
     `
      )
      shader.vertexShader =
        'varying vec3 localPoint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nlocalPoint=normalize(position);'
        )
      shader.fragmentShader = 'varying vec3 localPoint;\n' + shader.fragmentShader
    }
    root.add(animal)
    return { animal, light, j: i - 2 }
  })
  return (t, e, aspect) => {
    const fold = e.resolved ? smooth(e.age - e.phaseAt, 0, 1.26) : 0
    const unfold = smooth(e.age, 1.12, 3.26) * (1 - fold)
    pose(t, unfold)
    brood.forEach(({ animal, light, j }, i) => {
      const a = t * (0.81 + i * 0.052) + i * 2.38 + e.offset
      const note = e.age - (e.callAt ?? 0) - i * 0.31
      const flash = note < 0 ? 0 : Math.exp(-note * 2.88)
      const follow = e.resolved ? smooth(e.age - e.phaseAt, i * 0.109, 0.85 + 0.11 * i) : 0
      const spacing = (1.87 + 1.87 * unfold) * (1 - 0.55 * follow) * Math.min(1, 0.64 + 0.36 * aspect)
      animal.position.set(
        j * spacing + 0.46 * sin(a) + 1.46 * follow * e.side,
        1.71 +
          (1.29 + 0.48 * Math.max(0, 1 - aspect)) * cos(a) +
          0.78 * unfold * (1 - 0.27 * j * j) +
          0.37 * flash +
          follow * 1.28,
        1.11 * cos(a * 0.81) - 0.32 * j * j + follow * 1.3
      )
      animal.rotation.set(
        0.17 * cos(a),
        -0.23 * j + 0.76 * sin(a) - 1.46 * follow * e.side,
        0.09 * j + 0.32 * cos(a * 0.7) - follow * 1.27 * e.side,
        'YXZ'
      )
      animal.scale.setScalar((1.23 - 0.145 * abs(j)) * (0.56 + 0.44 * unfold))
      light.scale.set(1, 1.43, 1).multiplyScalar(0.88 + 0.48 * flash + 0.08 * sin(3 * a))
      light.children[0].material.opacity = 0.43 + 0.52 * flash
    })
  }
}
