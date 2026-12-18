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
    sheet(32, 6, (t, u) => {
      const side = u * 2 - 1
      const angle = i * tau / 4 + t * 1.65 + .27 * Math.sin(7 * t + i)
      const width = (.081 + .16 * Math.sin(t * Math.PI)) * (1 - t ** 3)
      const radius = .123 + t * .23 + side * width
      const fold = side * side * .081 * Math.sin(t * 29 + side * 1.6 + i) * (1 - t ** 3)
      return [radius * Math.cos(angle) + fold * Math.sin(angle),
        .675 - t * (2.31 + .27 * Math.sin(i * 4)) + fold * .17,
        radius * Math.sin(angle) - fold * Math.cos(angle), 0]
    })
  }
  // Short marginal fringe, rooted just inside the scalloped edge.
  for (let i = 0; i < 32; i++) {
    sheet(6, 1, (t, u) => {
      const a = tau * i / 32 + (u - .5) * .035 * (1 - t)
      const r = .92 - .11 * t + .046 * Math.sin(7 * t + i)
      return [r * Math.cos(a), .046 - t * (.34 + .18 * Math.sin(5 * i)), r * Math.sin(a), 1]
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
      varying float edge, warmth, visibility;
      void main() {
        float size = length(modelMatrix[0].xyz);
        float t = clock * (2.32 - .61 * size) + size * 82.;
        float d = max(0., -position.y);
        float pulse = pow(.5 + .5 * cos(t - d * 1.3), 2.);
        vec3 p = position;
        p.xz *= 1. - pulse * (.09 + .14 * smoothstep(.46, .99, length(p.xz)));
        p.y *= 1. + pulse * .22;
        p.x += d * (.15 + .16 * sin(t * .78 - 2.6 * d + p.z));
        p.z += d * .11 * sin(t * .52 - d * 2. + p.x);
        vec4 view = modelViewMatrix * vec4(p, 1.);
        edge = 1. - abs(dot(normalize(view.xyz), normalize(normalMatrix * normal)));
        disc = position.xz;
        part = tissue;
        warmth = .5 + .5 * sin(size * 31.);
        visibility = smoothstep(.35, 2.2, -view.z) * (1. - smoothstep(29., 41., -view.z));
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec3 part;
      varying vec2 disc;
      varying float edge, warmth, visibility;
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
          alpha = .31 * (1.-t);
        } else {
          float hem = smoothstep(.27,.5,abs(part.y - .5));
          col = mix(lilac, pearl, .18 + .57*hem + .18*edge);
          alpha = (.29 + .18*hem + .12*edge) * (1. - smoothstep(.48,1.,t)) * (.44 + .56*smoothstep(.04,.22,t));
        }
        gl_FragColor = vec4(col, alpha * visibility);
      }`
  })
  return new THREE.Mesh(medusa(), material)
}
