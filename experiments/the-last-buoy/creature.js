import * as THREE from 'three'
import { lamp } from './models.js'

const { sin, cos, PI } = Math
const tau = 2 * PI
export const point = (...p) => new THREE.Vector3(...p)
export const mix = (a, b, f) => new THREE.Color(a).lerp(new THREE.Color(b), f)
// The same load-bearing rays span the folded and fully open poses.
// Derive the normal field for both poses so the headlamp follows the folds.
function surface(parent, uniforms, film, motion, pigment) {
  const closed = [],
    open = [],
    colors = [],
    triangles = [],
    marks = []
  function grid(n, m, sample, paint, part = 0) {
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        const u = i / n,
          w = j / m,
          k = closed.length / 3
        const p = sample(u, w, 0)
        closed.push(...p.toArray())
        open.push(...sample(u, w, 1).toArray())
        colors.push(...new THREE.Color(typeof paint === 'function' ? paint(u, w, p) : paint).toArray())
        marks.push(part, u, w)
        if (i && j) triangles.push(k - m - 2, k - 1, k, k - m - 2, k, k - m - 1)
      }
  }
  function spine(spline, radius, paint, part = 0, n = 26) {
    const rows = [0, 1].map((pose) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const u = i / n
        const axis = spline(Math.min(1, u + 0.01), pose)
          .sub(spline(Math.max(0, u - 0.01), pose))
          .normalize()
        const x = point(0.25, 0, 1).cross(axis).normalize()
        const y = axis.clone().cross(x)
        return [spline(u, pose), x, y]
      })
    )
    grid(
      n,
      6,
      (u, w, pose) => {
        const [center, a, b] = rows[pose][Math.round(u * n)],
          r = radius(u)
        return center
          .clone()
          .addScaledVector(a, cos(w * tau) * r)
          .addScaledVector(b, sin(w * tau) * r)
      },
      paint,
      part
    )
  }
  function build() {
    if (!closed.length) return
    const geo = new THREE.BufferGeometry()
    const attr = (values) => new THREE.Float32BufferAttribute(values, 3)
    geo.setIndex(triangles)
    geo.setAttribute('position', attr(open))
    geo.computeVertexNormals()
    geo.setAttribute('raisedNormal', geo.attributes.normal.clone())
    geo.setAttribute('raised', geo.attributes.position)
    geo.setAttribute('position', attr(closed))
    geo.computeVertexNormals()
    geo.setAttribute('color', attr(colors))
    geo.setAttribute('mark', attr(marks))
    const mat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: film,
      depthWrite: !film
    })
    mat.customProgramCacheKey = () => motion + film + pigment
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      const common = 'uniform float beat, spread, sense, turn; varying vec3 restPos, tissue;\n'
      shader.vertexShader =
        common +
        'attribute vec3 raised,raisedNormal,mark;\n' +
        shader.vertexShader
          .replace(
            '#include <beginnormal_vertex>',
            `
          float fin=step(.5,mark.x)*step(mark.x,1.5);
          float open=mix(spread,sense,fin);
          vec3 objectNormal=normalize(mix(normal,raisedNormal,open));
        `
          )
          .replace(
            '#include <begin_vertex>',
            `
          restPos=position; tissue=mark;
          vec3 transformed=mix(position,raised,open);
          ${motion}
        `
          )
      shader.fragmentShader =
        common +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        float rim=pow(max(0.,1.-abs(dot(normalize(vNormal),normalize(vViewPosition)))),3.);
        vec3 q=restPos;
        float k=sin(q.z*3.+q.x*7.)*cos(q.x*4.-q.y*5.);
        float mot=sin(12.*q.z+k)*cos(17.*q.x+6.*q.y+k);
        float speck=sin(48.*q.z+mot)*sin(36.*q.x+2.*k);
        diffuseColor.rgb*=.91+.1*k+.08*mot+.06*speck;
        totalEmissiveRadiance+=vec3(.008,.071,.097)*rim+.09*diffuseColor.rgb;
        ${
          film
            ? `
        float ray=pow(.5+.5*cos(tissue.z*69.115),12.);
        float hem=smoothstep(.95,1.,tissue.y);
        float surf=.5+.5*sin(tissue.y*14.-beat*2.+4.*tissue.z);
        diffuseColor.a*=.46+.25*rim+.18*ray+.09*hem;
        totalEmissiveRadiance+=vec3(.032,.205,.24)*(.12+ray*.44+.5*hem+surf*.31)*(.56+.7*sense);
        `
            : `
        if(tissue.x>3.5 && tissue.x<4.5){
          float ring=.5+.5*sin(33.*tissue.y+1.3*mot);
          totalEmissiveRadiance=vec3(.055,.006,.008)*pow(1.-tissue.y,3.)*(.1+ring)*(.22+.78*spread);
          diffuseColor.rgb*=.025;
        } else if(tissue.x>1.5&&tissue.x<2.5){
          totalEmissiveRadiance+=diffuseColor.rgb*(.2+.43*spread)*(.7+.3*mot);
        } else if(tissue.x<.5){
          totalEmissiveRadiance+=vec3(.032,.062,.061)*smoothstep(.84,1.,mot)*smoothstep(.25,.72,q.y);
        }
        `
        }
        ${pigment}
      `
        )
    }
    const mesh = new THREE.Mesh(geo, mat)
    // The open pose can extend well beyond the closed geometry.
    mesh.frustumCulled = false
    parent.add(mesh)
    return mesh
  }
  return { grid, spine, build }
}

// Each species supplies its own swimming motion. Solid parts share a draw call,
// fins share another, and the same coordinates drive both sides of a joint.
export function creature(parent, motion = '', pigment = '') {
  const uniforms = { beat: { value: 0 }, spread: { value: 0 }, sense: { value: 0 }, turn: { value: 0 } }
  const hide = surface(parent, uniforms, false, motion, pigment)
  const fins = surface(parent, uniforms, true, motion, pigment)
  function build() {
    const body = hide.build()
    const film = fins.build()
    return { body, film }
  }
  function pose(time, spread, sense = spread, turn = 0) {
    uniforms.beat.value = time
    uniforms.spread.value = spread
    uniforms.sense.value = sense
    uniforms.turn.value = turn
  }
  return { hide, fins, build, pose, uniforms }
}

// Coordinates on a closed ellipsoid. The center may move between poses.
export function oval(mesh, center, x, y, z, color, part = 0, n = 16) {
  mesh.grid(
    n,
    2 * n,
    (u, w, s) => {
      const r = sin(PI * u)
      const p = typeof center === 'function' ? center(s) : center
      return p.clone().add(point(x * r * cos(w * tau), y * cos(u * PI), z * r * sin(w * tau)))
    },
    color,
    part
  )
}

export function glint(parent, p, size, hue = 0xff8135) {
  const light = lamp(parent, hue, p.x, p.y, p.z, size)
  light.children[0].material.opacity = 0.39
  return light
}
