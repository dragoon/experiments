import * as THREE from 'three'

const tau = Math.PI * 2
const smooth = THREE.MathUtils.smoothstep
// Longitudinal stations from the chin to the narrow tail stock.
// Each gives z, half-width, half-height and the local spine elevation.
const spine = [
  [-8.21,.012,.014,-.02], [-8.15,.48,.18,-.028], [-8.02,.8,.3,-.05],
  [-7.8,1.06,.43,-.08], [-7.46,1.26,.59,-.116], [-7,1.43,.77,-.14],
  [-6.4,1.56,.95,-.134], [-5.8,1.68,1.15,-.105], [-5.2,1.75,1.34,-.07],
  [-4.68,1.79,1.49,-.035], [-4.11,1.84,1.61,.01], [-3.44,1.88,1.7,.04],
  [-2.56,1.89,1.73,.045], [-1.6,1.85,1.71,.05], [-.5,1.73,1.64,.067],
  [.57,1.54,1.53,.086], [1.64,1.31,1.35,.103], [2.43,1.12,1.23,.119],
  [3.13,.971,1.1,.109], [3.92,.79,.96,.06], [4.68,.62,.82,.012],
  [5.38,.477,.69,-.04], [6.02,.363,.57,-.069], [6.61,.291,.446,-.074],
  [7.12,.27,.344,-.049], [7.56,.31,.23,-.022], [7.95,.24,.125,0], [8.17,.01,.01,0]
]

function anatomy() {
  const xyz = [], indices = [], colors = [], markings = []
  const ink = new THREE.Color(0x193846)
  const slate = new THREE.Color(0x436878)
  const pearl = new THREE.Color(0xd3e5df)
  const tint = new THREE.Color()
  // Shared vertices around a section keep the lighting continuous.
  function loft(stations, sides, sample, reverse = false) {
    const first = xyz.length / 3
    stations.forEach((section, i) => {
      for (let j = 0; j < sides; j++) {
        const [x,y,z,color,throat = 0,angle = 0] = sample(section, tau * j / sides)
        xyz.push(x,y,z)
        colors.push(color.r, color.g, color.b)
        markings.push(throat, angle, z)
        if (!i) continue
        const b = first + i * sides + j
        const c = first + i * sides + (j + 1) % sides
        if (reverse) indices.push(b - sides, c - sides, b, b, c - sides, c)
        else indices.push(b - sides, b, c - sides, b, c, c - sides)
      }
    })
  }
  loft(spine, 40, ([z,w,h,cy], a) => {
    const v = Math.cos(a)
    const chin = 1 - smooth(z, -7.5, -4)
    const x = Math.sin(a) * w * (1 - chin * v * .18 + chin * .16)
    const y = cy + v * h * (1 + .22*chin) - .08*chin
    const pale = smooth(-v, .42 + .17 * Math.sin(z * 1.42), .93)
    tint.copy(ink).lerp(slate, .24 + .34 * v * v).lerp(pearl, pale * (1 - .84 * smooth(z, .2, 6)))
    return [x,y,z,tint,1,Math.abs(Math.PI - a)]
  })

  // Low dorsal hump and swept, recurved fin.
  loft([[1.14,.33,2.29,4.39],[1.33,.26,2.68,4.01],[1.46,.18,2.92,3.61],
    [1.63,.105,3.11,3.49],[1.81,.058,3.35,3.55],[1.93,.004,3.61,3.62]],
    12, ([y,w,front,rear],a) => [w*Math.sin(a), y, front+(rear-front)*(.5+.5*Math.cos(a)), slate], true)

  function bump(x, y, z, w, h, length, color) {
    loft([-.99,-.7,0,.7,.99], 8, (u,a) => {
      const r = Math.sqrt(1-u*u)
      return [x+w*r*Math.sin(a),y+h*r*Math.cos(a),z+u*length,color]
    })
  }
  for (const side of [-1,1]) {
    // Long, swept pectorals. The knobs are part of the leading edge.
    const flipper = [
      [1.48,-.57,-3.93,-2.47,.25],[1.87,-.65,-3.81,-2.19,.307],
      [2.24,-.78,-3.52,-1.93,.275],[2.73,-.95,-3.09,-1.68,.21],
      [3.22,-1.12,-2.76,-1.32,.175],[3.71,-1.31,-2.36,-.96,.153],
      [4.17,-1.46,-1.9,-.64,.13],[4.62,-1.59,-1.39,-.33,.103],
      [5.05,-1.69,-.89,-.06,.076],[5.45,-1.74,-.35,.21,.047],
      [5.72,-1.72,.07,.33,.025],[5.85,-1.67,.32,.34,.005]
    ]
    const sections = []
    for (const [i,section] of flipper.entries()) {
      if (i > 1) {
        const mid = section.map((n,k) => (n+flipper[i-1][k])*.5)
        mid[2] -= .115
        sections.push(mid)
      }
      sections.push(section)
    }
    function blade([x,y,front,rear,h], a, white) {
      const u = .5 - .5 * Math.cos(a)
      const z = front + (rear - front) * u
      const v = Math.sin(a)
      tint.copy(ink).lerp(pearl,white)
      return [x*side*(z<1 ? 1.09 : 1.),y + v*h*(1.27-.66*u) - .061*u,z,tint]
    }
    loft(sections, 14, (section,a) => blade(section, a,
      smooth(section[0],1.98,3.59) * (.87 + .09*Math.cos(a)) + .04), side === 1)
    // A distinct central notch, crescent leading edge and swept tips.
    const fluke = [
      [0,0,7.18,8.19,.154],[.21,0,7.16,8.61,.18],[.49,.013,7.07,8.79,.201],
      [.86,.037,7.04,8.82,.191],[1.29,.075,7.12,8.83,.168],
      [1.72,.13,7.31,8.79,.148],[2.12,.194,7.55,8.81,.128],
      [2.5,.266,7.86,8.87,.108],[2.87,.321,8.2,9.02,.083],
      [3.17,.342,8.58,9.16,.06],[3.46,.33,8.99,9.34,.04],[3.7,.301,9.5,9.52,.004]
    ]
    loft(fluke, 16, (section,a) => blade(section,a,
      .085 + smooth(-Math.sin(a), .07, .62) * (.88 - .65*smooth(section[0],2.7,3.6))), side === 1)

    bump(side*1.793, -.145, -4.54, .079,.127,.239,slate)
    bump(side*1.842, -.144, -4.57, .059,.074,.102,new THREE.Color(0x060e18))
    bump(side*1.891, -.113, -4.607, .014,.017,.019,pearl)
    // Paired blowholes and sensory tubercles across the rostrum.
    bump(side*.132,1.433,-4.75,.072,.041,.161,ink)
    for (let i = 2; i < 9; i++) {
      const [z,w,h,y] = spine[i]
      const v = .56 + .175 * Math.sin(i * .79)
      bump(side * w * Math.sqrt(1-v*v) * (1-v*.08), y+h*v,z,.103,.088,.104,slate)
      if (side > 0 && i < 8) bump(0,y+h,z,.077,.066,.091,slate)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz,3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors,3))
  g.setAttribute('mark', new THREE.Float32BufferAttribute(markings,3))
  g.computeVertexNormals()
  return g
}

export function whale() {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true })
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec3 mark; varying vec3 hideMark;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n hideMark = mark;')
    shader.fragmentShader = 'varying vec3 hideMark;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float rim = pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),3.);
        totalEmissiveRadiance += .09*diffuseColor.rgb + vec3(.04,.34,.49)*rim;
        if (hideMark.x > .5) {
          float a = hideMark.y;
          float z = hideMark.z;
          float jaw = 1.58 - .29*smoothstep(-7.83,-5.19,z) + .18*smoothstep(-5.22,-4.53,z);
          float mouth = 1. - smoothstep(-4.96,-4.54,z);
          float pleats = .5 + .5*cos(a*33.);
          float detail = 1. - smoothstep(.055,.23,fwidth(a));
          float fleck = sin(a*17. + 2.*sin(z*3.)) * sin(5.*z + sin(a*29.));
          float mottle = sin(a*23.+z*3.) * sin(z*4. - a*7. + 2.*fleck);
          diffuseColor.rgb *= 1. + .085*fleck + .075*mottle;
          diffuseColor.rgb += vec3(.048,.057,.067)*smoothstep(.62,.96,mottle)*detail;
          float throat = (1.-smoothstep(-3.4,.8,z)) * (1.-smoothstep(.86,1.32,a));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.44,.546,.57), throat*.73);
          diffuseColor.rgb *= 1. - throat * detail * .49 * pow(pleats,3.);
          diffuseColor.rgb += vec3(.16,.23,.23)*mouth*(1.-smoothstep(.025,.14,abs(a-jaw+.13)));
          diffuseColor.rgb *= 1. - mouth * .93 * (1.-smoothstep(.012,.077,abs(a-jaw)));
        }
      `)
  }
  return new THREE.Mesh(anatomy(), material)
}

// Bend the spine vertically. The flukes pitch after the tail stock, while
// the pectorals trail independently during the longer glide between beats.
export function animateWhale(animal) {
  const rest = animal.geometry.attributes.position
  animal.geometry = animal.geometry.clone()
  const p = animal.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage)
  return (time, turn = 0) => {
    const t = time * 1.16 + .36 * Math.sin(.56*time)
    const drive=.18+.82*smooth(Math.cos(time*.31),-.65,.35)
    for (let i = 0; i < rest.count; i++) {
      const x = rest.getX(i), y = rest.getY(i), z = rest.getZ(i)
      const arm = z < 1 ? Math.max(0,Math.abs(x)-1.9) : 0
      const roll = arm * .184 * Math.sin(t*.67 - arm*.16 + Math.sign(x)*.52)
      const reach = Math.max(0,z+.6)
      const bend = .025 * reach * Math.sin(t - .246 * z)*drive
      const feather = smooth(z,6.9,8.8)*.46*Math.cos(t-2.1)*drive
      const curl = turn * (.016 * z * z + .019 * reach * reach)
      p.setXYZ(i, x - .55*curl, y + reach*Math.sin(bend) + roll + feather, z + reach*(Math.cos(bend)-1))
    }
    p.needsUpdate = true
    animal.geometry.computeVertexNormals()
  }
}
