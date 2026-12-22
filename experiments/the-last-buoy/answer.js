import { MathUtils } from 'three'
import { creature, mix, point, oval } from './creature.js'
import { randomStream, sub } from './ocean.js'

const { PI, cos, sin, sqrt } = Math
const { lerp, smoothstep: smooth } = MathUtils
const tau = 2 * PI
const night = 0x061120,
  shale = 0x192d40
const iris = 5,
  channel = 6,
  pearl = 7

// The stroke starts at the shoulder. Its delay increases down the flank
// and out along the flexible tips of the crown.
const swim = `
  if(mark.x>=5.) restPos=transformed;
  float farEnd = smoothstep(3.,39.,abs(position.x));
  float tip = max(0.,abs(position.y)-6.);
  transformed.y += 2.3*farEnd*sin(.78*beat-.16*position.x);
  transformed.z += 2.9*farEnd*sin(.61*beat-.125*position.x);
  transformed.x += tip*.13*sin(beat*.71+position.x*.31-tip*.21);
  transformed.z += tip*.17*cos(beat*.83-tip*.4);
`

// The eye moves under the lids. Derive the pupil and fibres in metres on
// the cornea, so they stay round while only a sliver is visible.
const markings = `
  if(tissue.x>4.5 && tissue.x<5.5){
    vec2 p = q.xy - vec2(.94*(1.-sense)+.075*sin(beat*1.2),-.18);
    float a=atan(p.y,p.x);
    float r=length(p)/2.54;
    float rib=sin(92.*a+sin(14.*r+5.*a)*2.+sin(a*21.)*2.);
    float hair=sin(233.*a+6.*sin(6.*a+r*4.));
    float wave=sin(a*29.+2.9*cos(r*8.+a*11.));
    float edge=r+.011*rib+.016*wave;
    float pupil=length(p*vec2(1.06+1.87*sense,.53));
    float margin=1.-smoothstep(.87,1.02,edge);
    vec3 fire=mix(vec3(2.17,.41,.047),vec3(.098,.025,.017),smoothstep(.4,1.,edge));
    fire*=.68+.24*rib+.14*hair+.18*wave;
    fire+=vec3(1.7,.91,.19)*exp(-9.*abs(pupil-1.07));
    fire+=vec3(.15,.6,.57)*exp(-35.*abs(edge-.92));
    vec3 sclera=vec3(.002,.008,.013)*(.8+.2*mot);
    vec3 eye=mix(sclera,fire,margin)*smoothstep(.96,1.025,pupil);
    float shade=pow(max(0.,4.*tissue.z*(1.-tissue.z)),.48);
    eye*=shade*smoothstep(.02,.43,spread)*(1.-.65*smoothstep(.58,.98,tissue.z));
    eye+=vec3(.17,.25,.23)*exp(-94.*abs(tissue.z-.042))*smoothstep(.14,.42,spread);
    float glint=length((p-vec2(-.68,.8))*vec2(1.,1.84));
    diffuseColor.rgb*=.03;
    totalEmissiveRadiance=eye+shade*vec3(.56,.92,1.)*
      (1.6*exp(-48.*glint*glint)+.31*exp(-9.*abs(glint-.44))+.016*max(0.,p.y));
  }else if(tissue.x>5.5){
    float d=length(vec2(q.x,q.y*1.5));
    float echo=exp(-.54*abs(d-turn));
    float spark=.5+.5*cos(beat*2.09-.37*d);
    vec3 blue=vec3(.075,.82,.92);
    totalEmissiveRadiance+=blue*(.028+.079*spark+1.98*echo)*
      (tissue.x>6.5?2.4:.42)*(.24+.76*spread);
  }else if(tissue.x<.5){
    float stria=sin(7.*q.y+2.*sin(.52*q.x+q.y)+.83*mot);
    diffuseColor.rgb*=.84+.16*stria;
    totalEmissiveRadiance+=vec3(.006,.014,.024)*smoothstep(.63,1.,stria);
  }
`

// A broadside section of a leviathan. X increases from its prow toward
// the tail. All ridges and the eye socket sit on the same curved surface.
function section(x) {
  const r = sqrt(Math.max(0, 1 - ((x - 3) / (x < 3 ? 22 : 57)) ** 2))
  return { h: 8.8 * r, w: 10.5 * r, y: 1.24 * sin(x * 0.122) }
}
function flank(x, y) {
  const s = section(x)
  return point(x, y, s.w * sqrt(Math.max(0, 1 - ((y - s.y) / Math.max(0.01, s.h)) ** 2)) - 8.4)
}

function socket(hide) {
  function lid(u, side, open) {
    const x = 2 * u - 1,
      arc = Math.max(0, 1 - x * x) ** 0.77
    const lift = side > 0 ? 2.59 : 2.46
    const y = 0.46 * x - 0.31 * x * x + side * (0.02 + open * lift) * arc
    const p = flank(x * 3.82, y)
    p.z += 0.11 + arc * (1.41 - 0.74 * open)
    return p
  }
  hide.grid(
    76,
    34,
    (u, v, s) => {
      const p = lid(u, -1, s).lerp(lid(u, 1, s), v)
      p.z += sin(PI * u) * sin(PI * v) * s * 1.06
      return p
    },
    night,
    iris
  )
  for (const side of [-1, 1]) {
    function fold(u, v, s) {
      const rim = lid(u, side, s)
      const p = flank(rim.x * (1 + v * 0.74), rim.y + side * v * (2.99 - s * 1.49) * sin(PI * u))
      const hump = side > 0 ? 0.73 : 0.37
      p.z = lerp(rim.z, p.z - 0.11, v) + sin(PI * v) * hump * sin(PI * u)
      return p
    }
    hide.grid(68, 22, fold, (u, v) => mix(0x392831, night, smooth(v, 0, 0.52)))
    for (let i = 0; i < 5; i++)
      hide.spine(
        (u, s) => fold(u, i * 0.166, s),
        (u) => (0.205 - i * 0.035) * sin(PI * u) ** 0.6,
        i === 0 ? 0x101221 : shale,
        0,
        50
      )
    for (let i = 0; i < 4; i++) {
      hide.spine(
        (u) => {
          const x = -10 + u * 26,
            y = side * (0.88 + 0.46 * i + 3.21 * sin(u * PI) + 0.56 * sin(2 * PI * u)) + 0.034 * x
          return flank(x, y)
        },
        (u) => sin(u * PI) ** 0.6 * (0.21 - 0.044 * i),
        shale,
        0,
        58
      )
    }
  }
}

export function answer(root) {
  const { hide, fins, pose, build } = creature(root, swim, markings)
  const random = randomStream(207)
  hide.grid(
    164,
    100,
    (u, v) => {
      const x = -19 + 79 * u,
        { h, w, y } = section(x)
      return point(x, y + h * sin(tau * v), w * cos(tau * v) - 8.4)
    },
    (u, v) => mix(0x284355, night, 0.57 + 0.23 * sin(v * tau) + 0.12 * cos(v * 31))
  )
  socket(hide)
  // Stepped bony plates, each carrying a branch of the returning signal.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      const x0 = 4.5 + i * 2.24
      const ridge = (u, v, s) => {
        const x = x0 + u * (5.45 + 0.92 * s) + v * 1.4 + 0.73 * sin(PI * u)
        const y = section(x).y + side * (0.53 + u * (section(x).h - 0.91))
        const p = flank(x, y)
        p.z += sin(u * PI) * (0.88 + 0.61 * s) * sin(v * PI)
        return p
      }
      hide.grid(24, 9, ridge, (u, v) => mix(night, 0x2d4c57, v * 0.64))
      hide.spine(
        (u, s) => ridge(u, 0.47, s),
        (u) => 0.058 * sin(u * PI),
        0x3a7781,
        channel
      )
      for (let k = 0; k < 4; k++) {
        const u = 0.11 + 0.09 * k + random() * 0.018
        const r = (0.118 + random() * 0.061) * (1 - 0.14 * k)
        oval(hide, (s) => ridge(u, 0.47, s), r, r * 0.76, r * 0.91, 0x719c99, pearl, 4)
      }
    }
    for (let j = 0; j < 3; j++) {
      const line = (u) => {
        const x = -16 + 24 * u,
          amp = 1.04 + j * 0.48 + 3.7 * sin(u * PI)
        const y = section(x).y + side * amp
        return flank(x, y)
      }
      hide.spine(line, (u) => 0.043 * sin(PI * u), 0x1d6070, channel, 50)
      for (let i = 0; i < 24; i++) {
        const u = (i + random() * 0.42) / 24
        const r = 0.047 + 0.08 * random() ** 2
        oval(hide, line(u), r * 1.45, r, r, 0x83ffe0, pearl, 4)
      }
    }
    // Draped sensing fins on the dorsal and ventral ridges.
    for (let i = 0; i < 15; i++) {
      const x0 = -10 + i * 2.88,
        length = (4.5 + 7.3 * random()) * (side > 0 ? 1 : 1.4)
      const spar = (u, v, s) => {
        const x = x0 + u * (7.6 + 5.8 * u - 3.2 * s) + v * (3 + u * 4)
        const base = section(x0)
        return point(
          x,
          base.y + side * (base.h * 0.72 + length * u * (0.54 + s * 0.46) * (1 - 0.46 * v)),
          -2.8 - u * u * 4 - 0.61 * sin(PI * v)
        )
      }
      fins.grid(20, 10, spar, 0x182434)
      hide.spine(
        (u, s) => spar(u, 0, s),
        (u) => 0.77 * (1 - u) ** 1.52,
        shale
      )
      hide.spine(
        (u, s) => spar(u, 0.24, s),
        (u) => 0.065 * (1 - u),
        shale,
        channel
      )
    }
  }
  build()
  let previous, bearing
  return (t, e, aspect) => {
    // A leviathan holds its course even if the pilot steers across the eye.
    if (previous !== e) {
      bearing = root.parent.rotation.y
      previous = e
    }
    root.parent.rotation.y = bearing
    const ahead = (sub.x - e.x) * sin(bearing) + (sub.z - e.z) * cos(bearing)
    const finale = !!e.branch
    const age = e.age,
      leave = e.resolved ? smooth(age - e.phaseAt, 0, 1.87) : finale ? smooth(age, 10, 13) : 0
    const call = age - (finale ? 6 : 5)
    const blink = smooth(age, finale ? 4.35 : 2.47, finale ? 6.5 : 4.6) * (1 - leave)
    const focus = smooth(call, -0.56, 0.51) * (1 - leave)
    const response = age - (e.echoAt ?? Infinity)
    const wave = call < 0 ? response : Math.min(call, response)
    const front = wave < 0 ? -20 : wave * 13
    pose(t, blink, focus, front)
    const dir = e.side ?? 1
    const enter = 1 - smooth(age, 0, finale ? 6 : 4.73)
    root.scale.x = dir
    const drift = finale ? 3.9 + 0.17 * call : (1.4 + 0.59 * call) * Math.min(1, aspect)
    root.position.x = dir * (enter * 23 - drift + leave * 14)
    root.position.y = (finale ? 2.53 : 2.2) - 13 * enter - 20 * leave + 0.34 * sin(t * 0.82)
    root.position.z = -enter * 19 - leave * 13 + Math.min(0, ahead - 8)
    root.rotation.z = dir * (0.058 + 0.13 * enter + 0.12 * leave)
  }
}
