import { clamp, distance } from './ocean.js'

let context, master, motor, engine, wash, water
let muted = false
let nextCall = 4
let nextCreak = 9
let drone, reef, surf
let nextBeacon = 0

function gain(level) {
  const node = context.createGain()
  node.gain.value = level
  node.connect(master)
  return node
}

function oscillator(hz, output, type = 'sine', start = 0) {
  const node = context.createOscillator()
  node.type = type
  node.frequency.value = hz
  node.connect(output)
  node.start(start)
  return node
}

export function listen() {
  if (muted || !window.AudioContext) return
  if (context) {
    if (context.state === 'suspended') context.resume()
    return
  }
  context = new AudioContext()
  master = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)
  master.gain.setTargetAtTime(0.56, context.currentTime, 0.4)
  engine = gain(0)
  motor = oscillator(43, engine, 'triangle')
  drone = gain(0.025)
  oscillator(55, drone)
  oscillator(55.25, drone)
  oscillator(82.4, drone)
  reef = gain(0.02)
  oscillator(220, reef)
  oscillator(329.63, reef)
  oscillator(440.37, reef)

  const buffer = context.createBuffer(1, context.sampleRate * 6, context.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const noise = context.createBufferSource()
  surf = buffer
  noise.buffer = buffer
  noise.loop = true
  wash = context.createBiquadFilter()
  wash.type = 'lowpass'
  wash.frequency.value = 340
  water = gain(0.27)
  noise.connect(wash).connect(water)
  noise.start()
}

export function silence(paused) {
  if (!context) return
  if (paused || muted) context.suspend()
  else context.resume()
}

export function toggle() {
  muted = !muted
  if (!muted) listen()
  silence(false)
  return muted
}

function note(from, to, volume, length, delay = 0, attack = 0.012, pan = 0) {
  const start = context.currentTime + delay
  const envelope = context.createGain()
  const panner = context.createStereoPanner()
  panner.pan.value = pan
  envelope.connect(panner).connect(master)
  envelope.gain.value = 0
  const tone = oscillator(from, envelope, 'sine', start)
  tone.frequency.setValueAtTime(from, start)
  tone.frequency.exponentialRampToValueAtTime(to, start + length)
  envelope.gain.setValueAtTime(0, start)
  envelope.gain.linearRampToValueAtTime(volume, start + attack)
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + length)
  tone.stop(start + length)
  tone.onended = () => {
    envelope.disconnect()
    panner.disconnect()
  }
}

// Moving bands of filtered water noise provide the attack of a wing, rattle or call.
function sweep(from, to, volume, length, pan = 0, delay = 0, resonance = 2) {
  const at = context.currentTime + delay
  const source = context.createBufferSource()
  source.buffer = surf
  source.loop = true
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = resonance
  filter.frequency.setValueAtTime(from, at)
  filter.frequency.exponentialRampToValueAtTime(to, at + length)
  const stereo = context.createStereoPanner()
  stereo.pan.setValueAtTime(pan, at)
  stereo.pan.linearRampToValueAtTime(-pan, at + length)
  const level = context.createGain()
  level.gain.setValueAtTime(0, at)
  level.gain.linearRampToValueAtTime(volume, at + length * 0.24)
  level.gain.exponentialRampToValueAtTime(0.0001, at + length)
  source.connect(filter).connect(level).connect(stereo).connect(master)
  source.start(at, Math.random() * 4)
  source.stop(at + length)
  source.onended = () => stereo.disconnect()
}

export function sound(action, side = 0) {
  if (!context || muted) return
  switch (action) {
    case 'shoal':
    case 'scatter':
      for (let i = 0; i < 16; i++) {
        const t = i * 0.071 + Math.random() * 0.05
        note(1000 + Math.random() * 900, 330, 0.035, 0.088, t, 0.002, Math.sin(i) * 0.82)
      }
      sweep(650, 2400, 0.27, 1.65, side)
      break
    case 'swarm':
      sweep(2400, 250, 0.54, 1.45, -side)
      note(740, 92, 0.11, 0.81, 0.12, 0.17)
      break
    case 'wing':
      note(109, 48, 0.17, 4.2, 0, 0.87, side)
      note(162, 73, 0.11, 3.5, 0.26, 0.92, -side)
      sweep(133, 470, 0.61, 3, side)
      break
    case 'pass':
      sweep(120, 970, 0.92, 2.4, side, 0, 0.7)
      sweep(1700, 78, 0.53, 1.85, -side, 0.36)
      note(77, 26, 0.22, 1.94, 0, 0.62)
      break
    case 'listen':
    case 'locate':
      for (let i = 0; i < 3; i++) {
        const hz = action === 'locate' ? 1230 : 949
        note(hz * 0.96, hz, 0.13 * 0.68 ** i, 0.6, i * 0.26, 0.004, side)
        note(463, 375, 0.066, 0.35, i * 0.26, 0.035, -side)
      }
      break
    case 'rush':
      sweep(1780, 83, 0.73, 1.3, side, 0, 0.7)
      break
    case 'chimes':
      for (const [i, hz] of [437, 660, 451, 585, 423].entries()) {
        note(hz, hz * 0.94, 0.081, 1.82, i * 0.31, 0.015, i * 0.37 - 0.74)
        note(hz * 2.63, hz * 2.6, 0.02, 0.76, i * 0.31, 0.01, i * 0.37 - 0.74)
      }
      break
    case 'grip':
      for (const t of [0, 0.24, 0.39, 0.87, 1.03]) {
        note(194, 58, 0.19, 0.21, t, 0.005, side)
        sweep(3200, 680, 0.3, 0.15, side, t)
      }
      break
    case 'silk':
      for (let i = 0; i < 5; i++) sweep(680 + i * 90, 2400 - i * 190, 0.24, 3.6, side, i * 0.1, 18)
      note(725, 410, 0.039, 3.4, 0, 0.86, side)
      break
    case 'stone':
    case 'grind':
      sweep(152, 57, 0.86, 2.81, side, 0, 0.67)
      for (let i = 0; i < 7; i++) {
        const t = i * 0.13 + Math.random() * 0.12
        note(87 + Math.random() * 42, 40, 0.084, 0.54, t, 0.028, side)
        if (action === 'grind') sweep(870, 120, 0.55, 0.43, side, t)
      }
      break
    case 'abyss':
    case 'choir':
      for (const [i, hz] of [48, 72, 97, 144, 217].entries()) {
        note(hz * 0.77, hz, 0.14 / (1 + i * 0.37), 4.6, i * 0.09, 1.1, side)
        note(hz, hz * 0.84, 0.071, 3.7, i * 0.13 + 0.5, 0.8, -side)
      }
      if (action === 'choir') sweep(89, 990, 0.8, 3.3, 0.6)
      break
    case 'lure':
      for (let i = 0; i < 5; i++) note(720, 343, 0.13, 0.32, i * 0.23, 0.006, 0.74)
      break
    case 'snare':
      sweep(2400, 160, 0.77, 1.2, 0.2)
      break
    case 'quake':
      sweep(380, 60, 0.92, 2.3, 0.63, 0, 0.6)
      break
    case 'crunch':
      sweep(2800, 170, 0.8, 0.52, 0.27, 0, 0.6)
      note(215, 31, 0.44, 0.92)
      note(413, 108, 0.17, 0.45, 0.1)
      break
    case 'silence':
      for (let i = 0; i < 3; i++) note(410 - i * 66, 80, 0.1, 1.4, i * 3, 0.09)
      note(145, 74, 0.115, 4, 9, 0.72)
      note(280, 156, 0.055, 4, 9, 0.82)
      break
    case 'reply':
      note(142, 65, 0.22, 4, 0, 0.65)
      note(695, 655, 0.12, 1, 0.3)
      note(695, 655, 0.13, 1, 1.05)
      break
    case 'pawl':
      note(345, 153, 0.035, 0.06, 0, 0.003)
      break
    case 'ratchet':
      note(104, 47, 0.27, 0.42, 0, 0.004)
      note(710, 550, 0.085, 0.14, 0.02, 0.005)
      for (let i = 0; i < 5; i++) note(235 + i * 35, 126, 0.064, 0.076, 0.04 + i * 0.052, 0.004)
      note(87, 45, 0.16, 0.26, 0.32)
      break
    case 'run':
      for (let i = 0; i < 9; i++) note(310 + i * 43, 155, 0.06, 0.09, i * 0.056, 0.004)
      break
    case 'snap':
      note(1380, 82, 0.18, 0.3, 0, 0.002)
      note(123, 48, 0.18, 0.38)
      break
    case 'tick':
      note(260, 104, 0.046, 0.08, 0, 0.004)
      break
    case 'bite':
      note(536, 850, 0.11, 0.24)
      break
    case 'hook':
      note(950, 1270, 0.08, 0.21)
      break
    case 'returnPing':
      // A slowed, two-octave answer to the sub's five sonar echoes.
      for (let i = 0; i < 5; i++) {
        note(244, 232, 0.22 * 0.65 ** i, 1.8, 0.46 * i, 0.048, side)
        note(122, 115, 0.13 * 0.64 ** i, 2.1, 0.46 * i, 0.11, -side)
      }
      break
    case 'ping':
      for (let i = 0; i < 5; i++) note(975, 930, 0.26 * 0.52 ** i, 1.35, 0.32 * i)
      note(490, 460, 0.115, 1.6)
      break
    case 'bump':
      note(110, 27, 0.43, 0.67)
      note(207, 155, 0.13, 0.25)
      break
    case 'dock':
      note(196, 196, 0.12, 2.6)
      note(293.66, 293.66, 0.09, 2, 0.35)
      break
    case 'complete':
      for (const [i, hz] of [220, 330, 392, 493.88, 587.33].entries()) note(hz, hz, 0.09, 4, i * 0.34, 0.16)
      break
    case 'recover':
      note(75, 115, 0.16, 1.32, 0, 0.38)
      note(186, 130, 0.048, 1.2, 0.15, 0.5)
      note(174, 65, 0.15, 0.32, 1.22)
      note(96, 39, 0.21, 0.45, 1.3)
      break
    case 'click':
      note(205, 80, 0.13, 0.09)
  }
}

export function mix(sub, goal) {
  if (!context || muted) return
  const now = context.currentTime
  const hush = sub.event && !sub.event.resolved ? 0.23 : 1
  const speed = Math.hypot(sub.vx, sub.vy, sub.vz) / 4.2
  motor.frequency.setTargetAtTime(42 + speed * 34, now, 0.14)
  engine.gain.setTargetAtTime(0.035 + sub.thrust * 0.18, now, 0.15)
  wash.frequency.setTargetAtTime(145 + 290 * Math.exp(-sub.y / 26) + speed * 390, now, 0.18)
  water.gain.setTargetAtTime((0.24 + speed * 0.16 + Math.sin(now * 0.52) * 0.05) * hush, now, 0.42)
  const depth = clamp((sub.y - 12) / 95, 0, 1)
  drone.gain.setTargetAtTime(0.018 + depth * 0.033, now, 1)
  reef.gain.setTargetAtTime(hush * 0.012 * (1 - depth) * (0.6 + 0.4 * Math.cos(now * 0.18)), now, 2)
  if (now > nextCreak && sub.y > 36) {
    nextCreak = now + 8 + Math.random() * 14
    const side = Math.random() < 0.5 ? -0.7 : 0.7
    note(245, 117, 0.038 * depth, 1.12, 0, 0.18, side)
    note(112, 66, 0.17 * depth, 1.95, 0.07, 0.2, side)
    note(479, 420, 0.025 * depth, 0.41, 0.46, 0.09, side)
  }
  if (!sub.event && now > nextCall && sub.whaleDistance < 64) {
    nextCall = now + 18 + Math.random() * 23
    const side = Math.sin(now * 0.29) * 0.85
    note(138, 77, 0.082, 6, 0, 1.4, side)
    note(276, 149, 0.039, 5, 0.3, 1.1, side)
    note(101, 163, 0.045, 4, 3, 0.92, side * 0.55)
  }
  const nearest = distance(sub, goal)
  if (!sub.ending && !sub.event && !sub.line && nearest < 48 && now > nextBeacon) {
    nextBeacon = now + 1.5 + nearest * 0.08
    const angle = Math.atan2(goal.x - sub.x, sub.z - goal.z) - sub.heading
    const frequency = goal.name ? 440 : 660
    note(
      frequency,
      frequency - 10,
      0.07 * (1 - nearest / 48) * (1 - 0.8 * speed),
      0.42,
      0,
      0.01,
      Math.sin(angle)
    )
  }
}
