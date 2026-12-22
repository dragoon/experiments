import * as THREE from 'three'
import { creature, mix, oval, point, glint } from './creature.js'
import { randomStream, sub } from './ocean.js'
const { sin, cos, PI } = Math
const { lerp, smoothstep: smooth } = THREE.MathUtils
const tau = 2 * PI,
  sides = [-1, 1],
  ink = 0x030911,
  slate = 0x173449

// The cable is to the left of the animal in the winch view. Two longer
// feeding arms reach for it while the shorter arms curl under the mantle.
export function collector(root) {
  const { hide, fins, pose, build } = creature(
    root,
    `
   float tip=smoothstep(.3,2.6,-position.y);
   transformed.x+=tip*.23*sin(beat*3.+position.y*3.+position.x*1.55);
   transformed.y+=tip*.17*cos(beat*2.3+position.x*2.);
   transformed.x*=1.+.042*sin(beat*4.+position.y*3.)*smoothstep(.45,1.9,position.y);
 `
  )
  const mantle = (u, w) => {
    const r = (0.92 + 0.08 * cos(10 * tau * w)) * sin(PI * u) ** 0.54 * (1.16 - 0.4 * u)
    return point(r * cos(tau * w) + 0.71 * u * u, 2.85 * u - 0.32, r * sin(tau * w) - 0.65 * u)
  }
  hide.grid(36, 60, mantle, (u, w) => mix(0x101229, 0x653b51, 0.23 + 0.23 * cos(10 * tau * w + u * 4)))
  oval(hide, point(0, 0, 0), 0.92, 0.72, 0.83, 0x201830)
  for (const side of sides) {
    const ruff = (u, w) =>
      mantle(0.21 + 0.74 * w, side === 1 ? 0 : 0.5).add(
        point(
          side * u * (0.36 + 0.63 * sin(w * PI)),
          0.31 * u * cos(17 * w),
          -0.92 * u + 0.36 * u * sin(w * 18)
        )
      )
    fins.grid(14, 56, ruff, 0x663951)
    for (let i = 0; i < 11; i++)
      hide.spine(
        (u) => ruff(u, i / 11),
        (u) => 0.044 * (1 - u),
        slate
      )
    // A horizontal pupil held between the two lids.
    const x = side * 0.55
    oval(hide, point(x, 0.06, 0.68), 0.42, 0.335, 0.24, ink)
    oval(hide, point(x, 0.06, 0.81), 0.296, 0.149, 0.126, 0xd66129, 2)
    hide.spine(
      (u) => point(x + (u - 0.5) * 0.62, 0.065 + 0.016 * cos(4 * PI * u), 0.929 - 0.096 * (2 * u - 1) ** 2),
      (u) => 0.059 * sin(u * PI),
      ink
    )
    glint(root, point(x - 0.09, 0.16, 0.922), 0.042)
    for (let i = 0; i < 5; i++) {
      const j = i / 4
      const arm = (u, s) => {
        const a = u * (4.96 - 1.79 * j) - 0.53 * j
        const reach = s * (i === 4 ? 1 : i === 3 ? 0.73 : 0.15)
        const x = side * (0.44 + 0.42 * j + sin(a) * (0.72 + 0.45 * j))
        return point(
          lerp(x, -3.32 + side * 0.27 * cos(u * 10), u * reach),
          -0.27 - u * (1.44 + j * 1.68) + u ** 2 * (1.22 * cos(a + 1.47) + reach * (2.57 + side * 0.46)),
          1.2 * j - 0.6 + u * (0.26 + 0.57 * cos(a * 1.56)) + 0.44 * reach * u
        )
      }
      hide.spine(
        arm,
        (u) => (0.244 - 0.054 * j) * (1 - u) ** 0.72,
        (u) => mix(0x382039, 0x964955, u),
        0,
        36
      )
      for (let k = 0; k < 14; k++) {
        const u = 0.12 + k * 0.057
        const r = 0.069 * (1 - u) ** 0.54
        const sucker = (s) => arm(u, s).add(point(0.035 * side, 0, (0.244 - 0.054 * j) * (1 - u) ** 0.72))
        hide.grid(
          4,
          9,
          (v, w, s) =>
            sucker(s).add(point(r * v * cos(tau * w), r * v * sin(tau * w), 0.025 + 0.045 * sin(PI * v))),
          (v) => mix(0x2c1122, 0xc7816e, sin(PI * v)),
          2
        )
      }
    }
  }
  build()
  return (t, e) => {
    const reach = smooth(e.age, 0.25, 2.22) * (e.resolved ? 1 - smooth(e.age - e.phaseAt, 0, 0.76) : 1)
    pose(t, reach)
    root.rotation.z = -0.29 + 0.08 * sin(t * 2)
    root.rotation.y = -0.61
    root.position.y = 0.14 * sin(t * 2.9)
  }
}

// The bell funnels light into an inner crown. Its oral arms stream down
// behind the opening and flare sideways while the headlamp is on.
export function veil(root) {
  const { hide, fins, pose, build } = creature(
    root,
    `
   float end=max(0.,1.45-position.y);
   float wave=sin(beat*1.85-end*.69+position.x*.65);
   transformed.x+=.117*end*wave;
   transformed.z+=.063*end*cos(beat*1.44-end*.84+position.x);
   transformed.y+=.24*wave;
   transformed.xz*=1.+.09*sin(beat*2.6+position.y*.64);
 `
  )
  function bell(u, w, s) {
    const a = tau * w,
      r = (2.71 + 2.81 * s) * sin(u * 2.06) * (0.96 + 0.04 * cos(22 * a))
    return point(r * cos(a), 4.5 - u ** 1.6 * (3.57 + 0.41 * cos(11 * a)) + 0.3 * s, r * sin(a) * 0.56)
  }
  fins.grid(32, 132, bell, (u, w) => mix(0x395488, 0x526182, 0.5 + 0.5 * cos(11 * tau * w)))
  for (let i = 0; i < 22; i++) {
    const w = i / 22
    hide.spine(
      (u, s) => bell(u, w, s),
      (u) => 0.047 * sin(u * PI),
      (u) => mix(0x211d40, 0x6694ac, u),
      2,
      24
    )
    hide.spine(
      (u, s) =>
        bell(1, w, s).add(
          point(
            cos(w * tau) * u * (1 + 2.48 * s) + 0.38 * u * cos(9 * u + i),
            -u * (6.82 + 2 * sin(64 * w)),
            u * sin(w * tau)
          )
        ),
      (u) => 0.053 * (1 - u),
      (u) => mix(0x6b9cac, 0x302a64, u),
      2,
      36
    )
  }
  for (const side of sides) {
    for (let i = 0; i < 5; i++) {
      const j = i / 4
      function stream(u, w, s) {
        const wave = u * 12 + j * 6
        return point(
          side *
            (0.32 +
              j * (1.9 + 2.24 * s) +
              u * j * 2 +
              0.72 * u * sin(wave) +
              w * (1.4 - u) * cos(wave * 0.54)),
          1.36 - u * (10.8 - 4.24 * j) - 0.55 * w * cos(13 * u),
          -0.41 + j + 0.67 * w * sin(wave * 0.54) + u * cos(wave)
        )
      }
      fins.grid(48, 11, stream, (u, w) => mix(0x724887, slate, w))
      hide.spine(
        (u, s) => stream(u, 0, s),
        (u) => 0.072 * (1 - u),
        0x497b92,
        2,
        40
      )
    }
  }
  for (let i = 0; i < 13; i++) {
    const a = (tau * i) / 13
    hide.spine(
      (u, s) =>
        point(
          cos(a) * (0.47 + sin(PI * u) + s * u),
          3.23 - u * 4.55,
          sin(a) * (0.46 + 0.74 * sin(PI * u)) + 0.84
        ),
      (u) => 0.18 * (1 - u),
      (u) => mix(0x313569, 0xc6f2d9, u),
      2
    )
  }
  const heart = glint(root, point(0, 1.92, 0.94), 0.34, 0xa5ffec)
  const { body, film } = build()
  // Keep every detail in the same fading volume when the lamps go dark.
  body.material.transparent = true
  film.material.depthWrite = true
  let glow = 1,
    lastTime,
    previous
  return (t, e) => {
    if (previous !== e) {
      previous = e
      glow = sub.light ? 1 : 0
      lastTime = t
    }
    const dt = Math.max(0, t - lastTime)
    lastTime = t
    glow = lerp(glow, sub.light && !e.resolved ? 1 : 0, 1 - Math.exp(-dt * 4.3))
    const open = glow * smooth(e.age, 0.4, 3.2)
    pose(t, open, open)
    body.material.opacity = 0.09 + 0.91 * glow
    film.material.opacity = 0.12 + 0.88 * glow
    heart.scale.setScalar(0.04 + glow * (0.66 + 0.29 * sin(t * 2.6)))
    root.position.y = 1.33 + 0.47 * sin(t * 1.62)
    root.rotation.z = 0.14 * sin(t * 0.76)
  }
}

// A buried crown crab. The distal feet stay planted as the knees rise.
export function sleeper(root) {
  const { hide, pose, build } = creature(root)
  const rand = randomStream(69)
  const lift = (s) => 0.31 + 3.83 * s
  const rock = 0x425969
  const shell = (u, w, s) => {
    const a = tau * w,
      r = sin(u * PI) * (0.96 + 0.048 * cos(a * 14) + 0.044 * sin(a * 9))
    return point(
      4.68 * r * cos(a),
      lift(s) + 2.45 * cos(PI * u) + 0.28 * r * sin(11 * a),
      3.56 * r * sin(a) - 0.95
    )
  }
  hide.grid(32, 84, shell, (u, w) => mix(0x0c1d2a, 0x586050, 0.41 + 0.14 * cos(w * tau * 14) + rand() * 0.35))
  for (let i = 0; i < 90; i++) {
    const u = 0.13 + rand() * 0.36,
      w = rand(),
      size = 0.29 + rand() ** 2 * 1.14,
      a = w * tau
    hide.spine(
      (v, s) =>
        shell(u, w, s).add(
          point(v * size * cos(a), size * v * (1.49 - u) + 0.33 * v * s, -0.56 * v + size * v * sin(a))
        ),
      (v) => size * 0.39 * (1 - v) ** 1.42,
      (v) => mix(rock, 0x849385, v),
      0,
      8
    )
  }
  const eyes = []
  let previous, facing
  for (const side of sides) {
    for (let i = 0; i < 4; i++) {
      const j = i / 3
      const hip = (s) => point(side * 2.35, lift(s) - 0.31, 1.16 - j * 4)
      const knee = (s) => point(side * (4.73 + j * 2 + s * 1.46), 0.34 + (3.1 + j * 2.36) * s, 2.1 - j * 7)
      const foot = point(side * (6.78 + 3.41 * j), -1.6, 4.55 - 9 * j)
      hide.spine(
        (u, s) => hip(s).lerp(knee(s), u),
        (u) => 0.62 - 0.26 * u,
        rock
      )
      hide.spine(
        (u, s) =>
          knee(s)
            .lerp(foot, u)
            .add(point(side * 0.53 * sin(u * PI), 0.48 * sin(u * PI), 0)),
        (u) => 0.45 * (1 - u ** 1.6),
        (u) => mix(rock, ink, u)
      )
      oval(hide, knee, 0.55, 0.62, 0.61, 0x35404a, 0, 7)
      hide.spine(
        (u, s) => knee(s).add(point(side * 0.81 * u, 1.43 * u, -0.61 * u)),
        (u) => 0.3 * (1 - u),
        rock
      )
      hide.spine(
        (u, s) =>
          hip(s)
            .lerp(knee(s), u)
            .add(point(0, -0.24, 0.41)),
        (u) => 0.074 * sin(PI * u),
        0xb35d33,
        2
      )
    }
    const claw = (s) => point(side * (2.67 + 2.6 * s), lift(s) - 0.65, 3.14 + s)
    hide.spine(
      (u, s) => point(side * 2, lift(s) - 1.1, 0).lerp(claw(s), u),
      (u) => 0.63 + 0.44 * u,
      rock
    )
    oval(hide, claw, 1.36, 1.17, 1.09, rock)
    for (const dir of sides) {
      const tip = (u, s) =>
        claw(s).add(
          point(-side * (0.27 + u * 2.26), dir * (0.41 + u * s * 1.29 + 0.73 * sin(u * PI)), 0.36 + u * 1.53)
        )
      hide.spine(
        tip,
        (u) => 0.8 * (1 - u) ** 0.65,
        (u) => mix(0x385260, 0x888673, u)
      )
      for (let j = 1; j < 9; j++)
        hide.spine(
          (u, s) => tip(j / 10, s).add(point(0, -dir * (0.87 - j * 0.048) * u, 0.19 * u)),
          (u) => 0.155 * (1 - u),
          0x99795c,
          0,
          6
        )
    }
    for (let i = 0; i < 6; i++)
      hide.spine(
        (u, s) =>
          point(
            side * (0.24 + i * 0.26 + 0.35 * sin(PI * u)),
            lift(s) + 0.43 - u * (1.64 - i * 0.13),
            2.22 + u * 1.23
          ),
        (u) => 0.218 * (1 - u),
        0x655543
      )
    for (let j = 0; j < 3; j++) {
      const socket = (s) => point(side * (1.02 + j * 0.48), lift(s) + 0.91 + 0.21 * j, 2.49 - 0.28 * j)
      oval(hide, socket, 0.45, 0.46, 0.42, ink, 0, 8)
      eyes.push({ light: glint(root, socket(0), 0.201 - j * 0.035), socket })
    }
  }
  build()
  return (t, e) => {
    if (previous !== e) {
      previous = e
      facing = root.parent.rotation.y
    }
    root.rotation.y = facing - root.parent.rotation.y
    const open = smooth(e.charge, 0.08, 1.67) * (e.resolved ? 1 - smooth(e.age - e.phaseAt, 0, 1.5) : 1)
    pose(t, open)
    for (const { light, socket } of eyes) {
      light.position.copy(socket(open))
      light.position.z += 0.4
      light.scale.set(1.45 * open, open ** 2, open)
    }
    root.position.y = open * 0.12 * sin(t * 3)
  }
}
