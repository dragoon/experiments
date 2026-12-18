import { clamp, distance } from './ocean.js'

let context, master, motor, engine, wash, water
let muted = false
let nextCall = 4
let nextCreak = 9
let drone, reef
let nextBeacon = 0

function gain(level) {
  const node = context.createGain()
  node.gain.value = level
  node.connect(master)
  return node
}

function oscillator(hz, output, type = 'sine') {
  const node = context.createOscillator()
  node.type = type
  node.frequency.value = hz
  node.connect(output)
  node.start()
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
  master.gain.setTargetAtTime(.56, context.currentTime, .4)
  engine = gain(0)
  motor = oscillator(43, engine, 'triangle')
  drone = gain(.025)
  oscillator(55, drone)
  oscillator(55.25, drone)
  oscillator(82.4, drone)
  reef = gain(.02)
  oscillator(220, reef)
  oscillator(329.63, reef)
  oscillator(440.37, reef)

  const buffer = context.createBuffer(1, context.sampleRate * 6, context.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const noise = context.createBufferSource()
  noise.buffer = buffer
  noise.loop = true
  wash = context.createBiquadFilter()
  wash.type = 'lowpass'
  wash.frequency.value = 340
  water = gain(.27)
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

function note(from, to, volume, length, delay = 0, attack = .012, pan = 0) {
  const start = context.currentTime + delay
  const envelope = context.createGain()
  const panner = context.createStereoPanner()
  panner.pan.value = pan
  envelope.connect(panner).connect(master)
  const tone = oscillator(from, envelope)
  tone.frequency.setValueAtTime(from, start)
  tone.frequency.exponentialRampToValueAtTime(to, start + length)
  envelope.gain.setValueAtTime(0, start)
  envelope.gain.linearRampToValueAtTime(volume, start + attack)
  envelope.gain.exponentialRampToValueAtTime(.0001, start + length)
  tone.stop(start + length)
  tone.onended = () => {
    envelope.disconnect()
    panner.disconnect()
  }
}

export function sound(action) {
  if (!context || muted) return
  switch (action) {
    case 'ping':
      for (let i = 0; i < 5; i++) note(975, 930, .26 * .52 ** i, 1.35, .32 * i)
      note(490, 460, .115, 1.6)
      break
    case 'bump':
      note(110, 27, .43, .67)
      note(207, 155, .13, .25)
      break
    case 'dock':
      note(196, 196, .12, 2.6)
      note(293.66, 293.66, .09, 2, .35)
      break
    case 'complete':
      for (const [i, hz] of [220, 330, 392, 493.88, 587.33].entries()) note(hz, hz, .09, 4, i * .34, .16)
      break
    case 'recover':
      note(75, 115, .16, 1.32, 0, .38)
      note(186, 130, .048, 1.2, .15, .5)
      note(174, 65, .15, .32, 1.22)
      note(96, 39, .21, .45, 1.3)
      break
    case 'click':
      note(205, 80, .13, .09)
  }
}

export function mix(sub, goal) {
  if (!context || muted) return
  const now = context.currentTime
  const speed = Math.hypot(sub.vx, sub.vy, sub.vz) / 4.2
  motor.frequency.setTargetAtTime(42 + speed * 34, now, .14)
  engine.gain.setTargetAtTime(.035 + sub.thrust * .18, now, .15)
  wash.frequency.setTargetAtTime(145 + 290 * Math.exp(-sub.y / 26) + speed * 390, now, .18)
  water.gain.setTargetAtTime(.24 + speed * .16 + Math.sin(now * .52) * .05, now, .2)
  const depth = clamp((sub.y - 12) / 95, 0, 1)
  drone.gain.setTargetAtTime(.018 + depth * .033, now, 1)
  reef.gain.setTargetAtTime(.012 * (1 - depth) * (.6 + .4 * Math.cos(now * .18)), now, 2)
  if (now > nextCreak && sub.y > 36) {
    nextCreak = now + 8 + Math.random() * 14
    const side = Math.random() < .5 ? -.7 : .7
    note(245, 117, .038 * depth, 1.12, 0, .18, side)
    note(112, 66, .17 * depth, 1.95, .07, .2, side)
    note(479, 420, .025 * depth, .41, .46, .09, side)
  }
  if (now > nextCall) {
    nextCall = now + 18 + Math.random() * 23
    const side = Math.sin(now * .29) * .85
    note(138, 77, .082, 6, 0, 1.4, side)
    note(276, 149, .039, 5, .3, 1.1, side)
    note(101, 163, .045, 4, 3, .92, side * .55)
  }
  const nearest = distance(sub, goal)
  if (!sub.finished && nearest < 48 && now > nextBeacon) {
    nextBeacon = now + 1.5 + nearest * .08
    const angle = Math.atan2(goal.x - sub.x, sub.z - goal.z) - sub.heading
    const frequency = goal.name ? 440 : 660
    note(frequency, frequency - 10, .07 * (1 - nearest / 48) * (1 - .8 * speed), .42, 0, .01, Math.sin(angle))
  }
}
