import { capacity, distance, echo, target, nearby, ping, recover, salvage, step, sub } from './ocean.js'
import { render, resize, orbit } from './scene.js'
import { scope } from './scope.js'
import * as audio from './audio.js'

const select = selector => document.querySelector(selector)
const canvas = select('#sea')
const menu = select('dialog')
const keys = new Set()
const depth = select('#depth span')
const ticks = select('#ticks')
const charge = select('#charge')
const power = select('#battery')
const cargo = select('#cargo')
const grab = select('#grab')
const message = select('#notice')
const light = select('#light')
const speaker = select('#audio')
const course = select('#course')
const destination = select('#destination')
const bearing = select('#bearing i')
const log = select('#log')
const sonar = select('#ping')
let drag = null
let noticeEnd = 0
let started = false
let lastFrame = performance.now()

function notify(text) {
  message.textContent = text
  noticeEnd = sub.time + 3
}

function clearInput() {
  drag = null
  keys.clear()
}

function pause() {
  clearInput()
  audio.silence(true)
  const minutes = Math.floor(sub.elapsed / 60)
  const seconds = String(Math.floor(sub.elapsed % 60)).padStart(2, '0')
  select('#stats').textContent = sub.delivered + ' delivered · ' + Math.round(sub.deepest) + ' m max · ' + minutes + ':' + seconds
  if (sub.finished) {
    select('h2').textContent = 'Dive complete'
    select('#instructions').textContent = 'All ten pieces of equipment are back at the buoys. Stay in the water as long as you like.'
    select('dl').hidden = true
    select('#restart').hidden = false
    select('#resume').textContent = 'Keep exploring'
  }
  menu.showModal()
}

function resume() {
  menu.close()
  select('#pause').blur()
  audio.listen()
  lastFrame = performance.now()
}

function action(code) {
  if (code === 'KeyM') {
    const muted = audio.toggle()
    speaker.classList.toggle('muted', muted)
    speaker.setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound')
    return
  }
  audio.listen()
  if (code === 'Space' && ping()) {
    started = true
    audio.sound('ping')
  }
  if (code === 'KeyL') {
    sub.light = !sub.light
    light.setAttribute('aria-pressed', String(sub.light))
    audio.sound('click')
  }
  if (code === 'KeyE') {
    if (recover()) {
      audio.sound('recover')
      notify(target().name ? 'Cargo secured · Head to ' + target().name : 'Salvage secured')
    } else if (sub.cargo.length === capacity) {
      notify('Hold full · Return to the orange buoy')
    } else {
      notify('Move closer to a gold signal')
    }
  }
}

const buttons = { '#ping': 'Space', '#audio': 'KeyM', '#light': 'KeyL', '#grab': 'KeyE' }
for (const [selector, code] of Object.entries(buttons)) {
  select(selector).onclick = event => {
    action(code)
    if (event.detail) event.currentTarget.blur()
  }
}
select('#pause').onclick = pause
select('#resume').onclick = resume
select('#restart').onclick = () => location.reload()
menu.oncancel = event => {
  event.preventDefault()
  resume()
}
window.addEventListener('blur', clearInput)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && started && !menu.open) pause()
  else if (document.hidden) audio.silence(true)
  else if (!menu.open) audio.silence(false)
})
const moveKeys = ['KeyR', 'KeyF', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight']
window.addEventListener('keydown', event => {
  if (menu.open || event.ctrlKey || event.metaKey || event.altKey) return
  const code = event.code
  if (code === 'Space' && event.target instanceof HTMLButtonElement) return
  if (moveKeys.includes(code)) {
    event.preventDefault()
    if (!event.repeat) audio.listen()
    keys.add(code)
    started = true
  } else if (!event.repeat && code === 'Escape') {
    event.preventDefault()
    pause()
  } else if (Object.values(buttons).includes(code)) {
    event.preventDefault()
    if (!event.repeat) action(code)
  }
})
window.addEventListener('keyup', event => keys.delete(event.code))

for (const [selector, key] of [['#rise', 'KeyR'], ['#dive', 'KeyF']]) {
  const button = select(selector)
  button.onpointerdown = event => {
    event.preventDefault()
    audio.listen()
    started = true
    button.setPointerCapture(event.pointerId)
    keys.add(key)
  }
  button.onlostpointercapture = () => keys.delete(key)
}

canvas.oncontextmenu = event => event.preventDefault()
canvas.onpointerdown = event => {
  if (drag) return
  audio.listen()
  started = true
  canvas.setPointerCapture(event.pointerId)
  drag = { orbit: event.button === 2, id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0 }
}
canvas.onpointermove = event => {
  if (drag?.id !== event.pointerId) return
  const x = event.clientX - drag.x
  const y = event.clientY - drag.y
  if (drag.orbit) {
    orbit(x, y)
    drag.x = event.clientX
    drag.y = event.clientY
    return
  }
  const length = Math.max(42, Math.hypot(x, y))
  drag.dx = x / length
  drag.dy = y / length
}
canvas.onlostpointercapture = event => {
  if (drag?.id === event.pointerId) drag = null
}

function controls() {
  const steering = drag && !drag.orbit
  const rudder = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))
  const throttle = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'))
  return {
    rudder: steering ? drag.dx : rudder,
    throttle: steering ? -drag.dy : throttle,
    ballast: Number(keys.has('KeyF')) - Number(keys.has('KeyR'))
  }
}

function guidance() {
  log.textContent = sub.delivered + ' / ' + salvage.length + ' delivered'
  course.hidden = sub.finished
  if (sub.finished) return
  const goal = target()
  const angle = Math.atan2(goal.x - sub.x, sub.z - goal.z) - sub.heading
  const turn = Math.atan2(Math.sin(angle), Math.cos(angle))
  const meters = distance(goal, sub)
  const vertical = Math.round(goal.y - sub.y)
  const aligned = Math.hypot(goal.x - sub.x, goal.z - sub.z) < 3
  bearing.style.left = (aligned ? 50 : 50 + turn * 49 / Math.PI) + '%'
  course.classList.toggle('dock', Boolean(goal.name))
  let label = goal.name || 'Signal'
  if (meters < 5 && !goal.name) label = 'Recover'
  else if (echo(goal) > .04 && !goal.name) label = 'Salvage'
  else if (!goal.name && meters < 42) label = 'Ping sonar'
  if (Math.abs(vertical) > 3 && (meters < 32 || goal.name || echo(goal) > .04 || vertical < 0)) {
    label += (vertical > 0 ? ' ↓ ' : ' ↑ ') + Math.abs(vertical) + ' m'
  }
  destination.textContent = sub.blocked ? 'Rise to clear the ridge' : label + ' · ' + Math.round(meters) + ' m'
}

function instruments() {
  guidance()
  sonar.disabled = Boolean(sub.pulse && sub.time - sub.pulse.start < 2.4)
  scope()
  depth.textContent = Math.round(sub.y)
  ticks.style.backgroundPositionY = -sub.y * 12 + 'px'
  power.textContent = Math.ceil(sub.power) + '%'
  charge.classList.toggle('low', sub.power < 25)
  cargo.textContent = sub.cargo.length + ' / ' + capacity
  grab.hidden = !nearby() || sub.cargo.length === capacity
  if (sub.time >= noticeEnd && message.textContent) message.textContent = ''
}

function frame(now) {
  requestAnimationFrame(frame)
  if (menu.open) return
  const dt = Math.min(.16, Math.max(0, (now - lastFrame) / 1000))
  lastFrame = now
  if (started) {
    const input = controls()
    const steps = Math.ceil(dt * 90)
    for (let i = 0; i < steps; i++) step(dt / steps, input, notify, audio.sound)
    audio.mix(sub, target())
    if (sub.finished && sub.time >= sub.finishTime + 3 && select('#restart').hidden) pause()
  } else {
    sub.time += dt
  }
  render(dt, drag)
  instruments()
}

window.addEventListener('resize', () => {
  resize()
  render(0, drag)
})
resize()
if (matchMedia('(pointer: coarse), (max-width: 920px)').matches) notify('Drag to steer · Hold Rise or Dive')
requestAnimationFrame(frame)
