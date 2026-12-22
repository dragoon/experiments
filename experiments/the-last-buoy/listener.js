import { point, mix, creature } from './creature.js'
import * as THREE from 'three'
import { lamp } from './models.js'

const { sin, cos, PI, pow, atan2, hypot } = Math
const tau = 2 * PI
const { lerp, smoothstep } = THREE.MathUtils
const indigo = 0x061421,
  deep = 0x020810,
  blue = 0x204958

const motion = `
          float trail=max(0.,-position.z+.1);
          float sway=sin(beat*1.28 - trail*.51);
          transformed.x+=trail*trail*(.018*sway+.033*turn);
          transformed.y+=.042*trail*cos(beat-.56*trail);
          float arm=max(0.,abs(transformed.x)-2.35);
          float bend=.056*arm*sin(beat*.94-arm*.43+position.z*.22);
          transformed.x+=sign(position.x)*arm*(cos(bend)-1.);
          transformed.y+=arm*sin(bend)*.71;
          transformed.y+=fin*smoothstep(1.9,6.,abs(position.x))*.21*sin(beat*2.+position.z*.37+position.x*.31);
          if(mark.x>2.5&&mark.x<3.5) transformed.x+=mark.y*mark.y*.54*sin(beat*1.6-mark.y*4.+position.x*1.7);
`

export function listener(root) {
  const { hide, fins, build, uniforms } = creature(root, motion)
  let seed = 781
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // From the hinge back towards the tip of the flexible tail.
  const sections = [
    [1.6, 2.46, 1.39, 0.1],
    [1.12, 2.67, 1.53, 0.18],
    [0.35, 2.69, 1.65, 0.25],
    [-0.7, 2.49, 1.58, 0.26],
    [-2.1, 2.02, 1.34, 0.21],
    [-3.4, 1.46, 1.08, 0.14],
    [-4.8, 1.05, 0.8, 0.08],
    [-6.2, 0.72, 0.56, 0.01],
    [-7.6, 0.47, 0.38, -0.04],
    [-9.1, 0.29, 0.26, -0.08],
    [-10.3, 0.21, 0.18, -0.02],
    [-11.2, 0.13, 0.12, 0.15],
    [-12.4, 0, 0, 0.52]
  ]
  function trunk(u, w, spread) {
    const f = u * (sections.length - 1),
      i = Math.min(sections.length - 2, Math.floor(f))
    const [z, r, h, y] = sections[i].map((a, k) => lerp(a, sections[i + 1][k], f - i))
    const s = sin(w * tau)
    return point(
      r * cos(w * tau),
      y + h * s - 1.32 * spread * (1 - smoothstep(u, 0, 0.3)) * Math.max(0, -s),
      z
    )
  }
  const countershade = (u, w) => mix(blue, indigo, smoothstep(sin(w * tau), -1, 0.12))
  hide.grid(48, 56, trunk, countershade)
  // The upper jaw is fixed to the skull. The throat unfolds underneath it.
  function lip(w, s) {
    const a = w * tau,
      x = cos(a),
      y = sin(a)
    return point(
      2.04 * x,
      -0.39 +
        0.12 * y +
        Math.max(0, y) * (0.2 + s * 0.53) +
        Math.min(0, y) * (0.05 + s * 1.82) -
        0.36 * x * x,
      3.58 - 1.15 * x * x + 0.21 * y + s * 0.24 * Math.min(y, 0)
    )
  }
  function mask(u, w, s) {
    const p = lip(w, s).lerp(trunk(0, w, s), u)
    p.y += sin(PI * u) * (0.32 * sin(w * tau) + 0.18)
    p.x += sin(PI * u) * cos(w * tau) * 0.21
    return p
  }
  hide.grid(12, 56, mask, (u, w) => mix(mix(0x3b5261, deep, u), countershade(0, w), smoothstep(u, 0, 1)))
  hide.grid(
    16,
    56,
    (u, w, s) => {
      const p = lip(w, s)
      p.x *= 1 - u ** 1.65
      p.y = lerp(p.y, -0.48 - 0.3 * s, u ** 1.36)
      p.z -= u * 2.4
      return p
    },
    (u, w) => mix(0x37182a, 0x01040c, smoothstep(u, 0, 0.41)),
    4
  )
  for (const sign of [-1, 1]) {
    // Paired banks of translucent, inward-facing filtering spines.
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 40; i++) {
        const a = (i + 0.35 + row * 0.38 + 0.19 * random()) / 40
        const w = sign < 0 ? 0.5 + a * 0.5 : a * 0.5
        const length =
          (0.23 + random() ** 2 * 0.51 + (i % 6 === 2 ? 0.41 : 0)) * pow(sin(a * PI), 0.38) * (row ? 0.81 : 1)
        const tilt = (random() - 0.5) * 0.13
        const radius = (row ? 0.032 : 0.05) * (0.68 + length * 0.47)
        hide.spine(
          (u, s) => {
            const p = lip(w, s)
            p.x += u * tilt - p.x * (0.12 * u ** 2 + 0.028 * row)
            p.y -= sign * (u * length * (0.18 + 0.82 * s) - 0.04 + row * 0.063)
            p.z -= 0.025 + 0.31 * u * u + 0.21 * row
            return p
          },
          (u) => radius * pow(1 - u, 0.82),
          (u) => mix(0x26323e, row ? 0x637881 : 0x9db1a8, smoothstep(u, 0.02, 0.88)),
          2,
          5
        )
      }
    // A heavy brow and lateral line of recessed acoustic pits.
    const brow = (u, s) => mask(0.2 + 0.72 * u, sign === 1 ? 0.147 - 0.084 * u : 0.353 + 0.084 * u, s)
    hide.spine(brow, (u) => 0.096 * pow(sin(PI * u), 0.89), 0x0a1b26)
    for (let j = 0; j < 3; j++) {
      const o = brow(0.43 + 0.173 * j, 0)
      o.y -= 0.16
      o.z += 0.15
      o.x += 0.071 * sign
      const r = [0.082, 0.057, 0.034][j]
      const bulb = lamp(root, 0xff8239, o.x, o.y, o.z, r)
      bulb.scale.y = 0.85
      bulb.children[0].material.opacity = 0.42
    }
    // Tapered sensory blades streak back from the corners of the skull.
    for (let j = 0; j < 3; j++)
      hide.spine(
        (u, s) => {
          const p = lip(sign === 1 ? 0 : 0.5, s)
          return p.add(
            point(
              sign * (0.22 + (0.73 + 0.56 * j) * sin(u * PI * 0.78)),
              0.24 - j * 0.36 - u * (2.1 + 0.58 * j),
              -0.64 - u * (4.9 - 0.41 * j)
            )
          )
        },
        (u) => 0.142 * pow(1 - u, 0.85),
        (u) => mix(indigo, 0x456275, u),
        3
      )
    // A pair of long, solid leading edges over a translucent scalloped fan.
    for (const upper of [-1, 1]) {
      function wing(u, w, s) {
        const l = (upper > 0 ? 1 : 0.9) * (1 - 0.36 * w)
        const r = u * l
        const tip = 0.5 + 0.5 * cos(w * 11 * tau)
        const x =
          sign * (1.52 + (3.15 + 3.81 * s) * r + 0.52 * sin(u * PI) + pow(u, 4) * (0.25 * tip - 0.4 * w))
        const y =
          0.25 +
          upper *
            (0.26 +
              (0.8 + 2.68 * s) * r +
              1.02 * sin(PI * u) * (1 - w) +
              u * u * (0.24 * cos(w * 5.4) - 1.39 * w))
        const z =
          1.18 -
          3.92 * w -
          pow(u, 1.61) * (9.6 - 5.48 * s + 1.72 * w) +
          0.75 * sin(PI * u) +
          0.48 * tip * u ** 3
        return point(x, y, z)
      }
      fins.grid(24, 88, wing, (u, w) => mix(0x07101b, 0x346476, u * 0.53 + w * 0.18), 1)
      hide.spine(
        (u, s) => wing(u, 0, s),
        (u) => 0.34 * (1 - u) ** 1.13,
        (u) => mix(0x0a1b2b, 0x466e80, u),
        1
      )
      for (let j = 0; j <= 11; j++) {
        const w = j / 11
        hide.spine(
          (u, s) => {
            const p = wing(Math.min(1, u * 1.16), w, s)
            const k = Math.max(0, u * 1.16 - 1)
            return p.add(point(sign * k * (12 - 3 * w), upper * k * (10 - 13 * w), -k * (12 - 2 * w)))
          },
          (u) => (0.062 - 0.023 * w) * (1 - u) ** 0.78,
          (u) => mix(deep, 0x608a9d, u * u),
          1,
          29
        )
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = sign > 0 ? 0.94 - i * 0.004 : 0.56 + i * 0.004
      hide.spine(
        (u, s) =>
          trunk(0.04 + 0.025 * i + 0.03 * sin(PI * u), x + 0.117 * u * sign, s).add(
            point(0.032 * sign, 0, 0)
          ),
        (u) => 0.046 * sin(u * PI),
        0x205464,
        2
      )
    }
    for (let k = 0; k < 3; k++)
      hide.spine(
        (u, s) => {
          const p = trunk(0.07 + k * 0.058, 0.25 - sign * 0.066, s)
          return p.add(
            point(
              sign * (0.36 + 0.77 * u) * u,
              u * (2.01 - k * 0.43) * (0.49 + 0.51 * s),
              -u * u * (2.3 - k * 0.2)
            )
          )
        },
        (u) => 0.19 * (1 - u) ** 1.55,
        0x132739
      )
    // Caudal fins.
    fins.grid(
      22,
      22,
      (u, w, s) =>
        point(sign * u * (2.71 - 2.5 * w), 0.06 + u * (0.67 + sin(w * 4) * 0.31), -9.1 - w * 3.1 - u * 3.9),
      (u) => mix(indigo, blue, u)
    )
  }
  build()
  // The fins catch the pulse first. The head fixes on its source and the tail follows.
  const delta = (a, b) => atan2(sin(b - a), cos(b - a))
  let previous, yaw, pitch, lift, last, release
  return (t, e) => {
    const age = e.age - e.phaseAt
    const hunt = e.phase === 'wind' || e.phase === 'strike'
    const leaving = e.phase === 'leave'
    const heading = root.parent.rotation.y
    if (e !== previous) {
      previous = e
      last = e.age
      yaw = heading + e.side * 1.26
      pitch = 0
      lift = 1.25
      release = null
    }
    const dt = Math.max(0, e.age - last)
    last = e.age
    const k = hunt ? (e.phase === 'strike' ? 1 : smoothstep(age / e.wind, 0, 0.66)) : 0
    let bank = 0
    if (e.phase === 'watch') {
      const a = e.age * 0.31 + e.offset
      yaw = e.site ? atan2(-8 * sin(a), 7 * cos(a)) : heading + e.side * (1.26 + 0.14 * sin(t))
      pitch = 0.04 * sin(t * 0.62)
      lift = 1.78 + 0.14 * sin(t * 0.74)
    } else if (hunt) {
      const target = e.aim
      const h = atan2(target.x - e.x, target.z - e.z)
      const p = atan2(target.y - e.y, hypot(target.x - e.x, target.z - e.z))
      if (!release) release = { yaw, pitch, lift }
      const arc = delta(release.yaw, h)
      yaw = release.yaw + arc * k
      pitch = lerp(release.pitch, p - 0.08, k)
      lift = lerp(release.lift, 2.24, k)
      bank = Math.sin(PI * k) * arc * 0.205
    } else if (leaving) {
      const h = e.bait
        ? atan2(e.bait.x - e.x, e.bait.z - e.z)
        : atan2(e.side * cos(e.heading), e.side * sin(e.heading))
      const arc = delta(yaw, h)
      bank = arc * 0.24 * smoothstep(age, 0, 0.26)
      yaw += arc * (1 - Math.exp(-dt * 2.25))
      pitch *= Math.exp(-dt * 3)
    }
    const relax = Math.exp(-dt * 4.1)
    uniforms.beat.value = t
    uniforms.spread.value = leaving ? uniforms.spread.value * relax : hunt ? smoothstep(k, 0.43, 1) : 0
    uniforms.sense.value = leaving
      ? lerp(0.13, uniforms.sense.value, relax)
      : lerp(0.13, 1, smoothstep(k, 0, 0.76))
    uniforms.turn.value = lerp(bank * 3, uniforms.turn.value, Math.exp(-dt * 5))
    root.position.y = lift
    root.rotation.set(pitch, yaw - heading, 0.042 * sin(t * 0.92) + bank, 'YXZ')
  }
}
