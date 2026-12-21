import * as THREE from 'three'

// One translucent mesh per animal. Draw the folded tissue first, then the
// mantle over it so the internal details remain visible through the bell.
function medusa() {
  const positions = [], tissue = [], indices = []
  function sheet(rows, cols, sample) {
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        const [x, y, z, kind] = sample(i / rows, j / cols)
        const k = positions.length / 3
        positions.push(x, y, z)
        tissue.push(i / rows, j / cols, kind)
        if (!i || !j) continue
        const a = k - cols - 2
        indices.push(a, k - 1, k, a, k, a + 1)
      }
    }
  }
  const tau = Math.PI * 2
  // Four broad oral arms with ruffled, tapering edges.
  for (let i = 0; i < 4; i++) {
    sheet(38, 7, (t, u) => {
      const side = u * 2 - 1
      const angle = i * tau / 4 + t * 1.65 + .27 * Math.sin(7 * t + i)
      const width = (.065 + .12 * Math.sin(t * Math.PI)) * (1 - t ** 3)
      const radius = .123 + t * .23 + side * width
      const fold = side * side * .081 * Math.sin(t * 29 + side * 1.6 + i) * (1 - t ** 3)
      return [radius * Math.cos(angle) + fold * Math.sin(angle),
        .675 - t * (1.76 + .24 * Math.sin(i * 4)) + fold * .17,
        radius * Math.sin(angle) - fold * Math.cos(angle), 0]
    })
  }
  // Short marginal fringe, rooted just inside the scalloped edge.
  for (let i = 0; i < 32; i++) {
    sheet(21, 1, (t, u) => {
      const a = tau * i / 32 + (u - .5) * .032 * (1 - t)
      const r = .94 - .16 * t + .083 * Math.sin(8 * t + i)
      return [r * Math.cos(a), .046 - t * (i%3 ? .38 + .14 * Math.sin(5*i) : 2.55 + .87 * Math.sin(i*1.7)), r * Math.sin(a), 1]
    })
  }
  sheet(14, 64, (t, u) => {
    const a = u * tau
    const r = Math.sin(1.84 * t) * (1 + .021 * Math.cos(8 * a) * t ** 3)
    const y = .58 * Math.cos(1.84 * t) + .103 + .032 * Math.cos(8 * a) * t ** 6
    return [r * Math.cos(a), y, r * Math.sin(a), 2]
  })
  const geo = new THREE.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('tissue', new THREE.Float32BufferAttribute(tissue, 3))
  geo.computeVertexNormals()
  return geo
}

export function jellyfish(clock) {
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
    uniforms: { clock },
    vertexShader: `
      uniform float clock;
      attribute vec3 tissue;
      varying vec3 part;
      varying vec2 disc;
      varying float edge, warmth, visibility, deep, beat;
      void main() {
        float size = length(modelMatrix[0].xyz);
        float t = clock * (2.32 - .61 * size) + size * 82.;
        float d = max(0., -position.y);
        deep = smoothstep(21.,98.,-modelMatrix[3].y);
        beat = .72+.28*cos(t);
        float pulse = pow(.5 + .5 * cos(t - d * 1.3), 2.);
        vec3 p = position;
        p.xz *= 1. - pulse * (.035 + .19 * smoothstep(.46, .99, length(p.xz)));
        p.y *= 1. + pulse * .22;
        p.x += d * (.05 + .115 * sin(t * .78 - 2.6 * d + p.z));
        p.z += d * .085 * sin(t * .52 - d * 2. + p.x);
        vec4 view = modelViewMatrix * vec4(p, 1.);
        edge = 1. - abs(dot(normalize(view.xyz), normalize(normalMatrix * normal)));
        disc = position.xz;
        part = tissue;
        warmth = .5 + .5 * sin(size * 31.);
        visibility = smoothstep(.35, 2.2, -view.z) * (1. - smoothstep(35., 53., -view.z));
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec3 part;
      varying vec2 disc;
      varying float edge, warmth, visibility, deep, beat;
      void main() {
        vec3 pearl = mix(vec3(.23,.66,.82), vec3(.77,.44,.67), warmth);
        vec3 lilac = mix(vec3(.39,.26,.68), vec3(.72,.28,.44), warmth);
        float t = part.x;
        float alpha;
        vec3 col;
        if (part.z > 1.5) {
          float rim = smoothstep(.9, .98, t);
          float rib = pow(.5 + .5 * cos(part.y * 100.531 + .6*sin(t*8.)), 9.);
          rib *= smoothstep(.24,.63,t) * (1. - smoothstep(.015,.11,fwidth(t)));
          // Four horseshoe markings seen through the translucent dome.
          vec2 lobe = abs(disc);
          float ring = abs(length(lobe - vec2(.202)) - .142);
          float petal = (1. - smoothstep(.018,.053,ring)) * smoothstep(.245,.36,lobe.x+lobe.y);
          float glint = edge * edge;
          alpha = .115 + .32*glint + .36*rim + .135*rib + .43*petal;
          col = mix(lilac, pearl, .55 + .4*glint) + .17*rim + vec3(.34,.13,.04)*petal;
        } else if (part.z > .5) {
          col = pearl;
          alpha = .71 * (1.-t*t);
        } else {
          float hem = smoothstep(.27,.5,abs(part.y - .5));
          col = mix(lilac, pearl, .18 + .57*hem + .18*edge);
          alpha = (.29 + .18*hem + .12*edge) * (1. - smoothstep(.48,1.,t)) * (.44 + .56*smoothstep(.04,.22,t));
        }
        vec3 luminous=mix(vec3(.12,1.2,2.),vec3(1.15,.35,2.3),warmth);
        col=mix(col*1.42, col*.8+luminous*(1.15+2.7*edge*edge)*beat,deep);
        gl_FragColor = vec4(col, clamp(alpha*visibility,0.,.94));
      }`
  })
  const animal=new THREE.Mesh(medusa(),material)
  // Sparse translucent halo. Depth testing keeps it behind the sub and rocks.
  const pixels=new Uint8Array(64*64)
  for(let i=0;i<pixels.length;i++){
    const r=Math.hypot((i%64)-31.5,Math.floor(i/64)-31.5)/32
    pixels[i]=Math.round(255*Math.max(0,1-r)**2)
  }
  const halo=new THREE.DataTexture(pixels,64,64,THREE.RedFormat)
  halo.magFilter=THREE.LinearFilter
  halo.needsUpdate=true
  const cloud=new THREE.SpriteMaterial({map:halo,transparent:true,depthWrite:false,
    blending:THREE.AdditiveBlending,opacity:.42})
  cloud.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor.rgb *= texture2D(map,vMapUv).r;')
  }
  const glow=new THREE.Sprite(cloud)
  glow.scale.set(5.2,4.9,1)
  animal.add(glow)
  return animal
}
