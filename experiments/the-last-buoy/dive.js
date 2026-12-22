import { drawDial } from './dial.js'
import { buoys, distance, echo, target, nearby, ping, salvage, step, sub, reserve } from './ocean.js'
import { campaign as c, slots, depthLimit, restored, warning } from './campaign.js'
import { relays } from './catalog.js'
import { cast, drop, press } from './line.js'
import { station } from './station.js'
import { launchDecoy } from './signals.js'
import { render, resize, orbit } from './scene.js'
import { scope } from './scope.js'
import * as audio from './audio.js'

const $ = (id) => document.getElementById(id)
const canvas = $('sea'),
  menu = document.querySelector('dialog'),
  keys = new Set()
let drag = null,
  started = false,
  noticeEnd = 0,
  lastFrame = performance.now()

function notify(text) {
  $('notice').textContent = text
  noticeEnd = sub.time + 3.8
}
function clearInput() {
  drag = null
  keys.clear()
  if (sub.line) sub.line.held = false
}
function resume() {
  menu.close()
  $('pause').blur()
  audio.listen()
  lastFrame = performance.now()
  started = true
}
function ending(branch) {
  clearInput()
  sub.pulse = null
  sub.reply = null
  sub.ending = {
    id: 7,
    branch,
    age: 0,
    x: sub.x + Math.sin(sub.heading) * 14,
    y: sub.y,
    z: sub.z - Math.cos(sub.heading) * 14,
    heading: sub.heading
  }
  $('final').hidden = false
  $('continue').hidden = true
  document.body.classList.add('ending')
  audio.sound(branch === 'send' ? 'reply' : 'silence')
}
const open = station(clearInput, resume, notify, ending)
function finale(dt) {
  const e = sub.ending,
    send = e.branch === 'send'
  sub.time += dt
  const before = e.age
  e.age = Math.min(13, e.age + dt)
  if (send && before < 6 && e.age >= 6) audio.sound('ping')
  if (send && before < 9 && e.age >= 9) {
    e.echoAt = e.age
    audio.sound('returnPing')
  }
  const i = Math.min(3, Math.floor(e.age / 3))
  document.querySelector('#final small').textContent = send
    ? 'THE SILENT NETWORK  /  TRANSMIT'
    : 'THE SILENT NETWORK  /  SHUTDOWN'
  document.querySelector('#final h2').textContent = send ? 'The reply' : 'Still water'
  document.querySelector('#final p').textContent = (
    send
      ? [
          'A pulse leaves the buoy.',
          'The entire shelf lights up.',
          'Something rises beneath you.',
          'Your first call returns, in your own rhythm.'
        ]
      : [
          'The Trench falls silent.',
          'Sounding goes dark.',
          'The last echo fades from Kelp.',
          'A whale calls. This time, nothing answers.'
        ]
  )[i]
  $('continue').hidden = e.age < 10
}
$('continue').onclick = () => {
  sub.ending = null

  sub.reply = null
  document.body.classList.remove('ending')
  $('final').hidden = true
  notify('Home buoy · The final switch is available')
}

function work() {
  if (sub.line) return press(sub, notify, audio.sound)
  if (sub.docked) {
    const i = buoys.indexOf(sub.checkpoint) - 1
    const ready = i < 0 ? restored() : !c.active.includes(i) && c.secured.includes(relays[i].key)
    return open(ready ? 'Transmissions' : 'Cargo')
  }
  const item = nearby()
  if (!item) return action('KeyQ')
  if (!cast(sub, null, item)) notify('Hold full · Return to a buoy')
}
function action(code) {
  if (menu.open || sub.ending) return
  started = true
  audio.listen()
  if (code === 'KeyM') {
    const muted = audio.toggle()
    $('audio').classList.toggle('muted', muted)
    $('audio').setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound')
  } else if (code === 'Space' && ping()) audio.sound('ping')
  else if (code === 'KeyG') launchDecoy(sub, audio.sound)
  else if (code === 'KeyL') {
    sub.light = !sub.light
    $('light').setAttribute('aria-pressed', String(sub.light))
    audio.sound('click')
  } else if (code === 'KeyB' && !sub.docked) sub.returnMode = !sub.returnMode
  else if (code === 'KeyJ') open('Field journal')
  else if (code === 'Escape') open()
  else if (code === 'KeyX') drop(sub, 'Line released', notify)
  else if (code === 'KeyE') work()
  else if (code === 'KeyQ' && !sub.line) {
    if (!sub.focus || sub.docked) notify('Approach visible fish and face the school')
    else if (!cast(sub, sub.focus)) notify('Tank full · Return to a buoy')
  }
}

for (const [id, key] of Object.entries({
  audio: 'KeyM',
  light: 'KeyL',
  decoy: 'KeyG',
  ping: 'Space',
  grab: 'KeyE',
  berth: 'KeyE',
  catch: 'KeyQ',
  cut: 'KeyX',
  book: 'KeyJ',
  pause: 'Escape'
})) {
  $(id).onclick = (e) => {
    e.currentTarget.blur()
    action(key)
  }
}
window.addEventListener('blur', () => {
  clearInput()
  if (started && !menu.open && !sub.ending) open()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (started && !menu.open && !sub.ending) open()
    audio.silence(true)
  } else if (!menu.open) audio.silence(false)
})

const moveKeys = [
  'KeyR',
  'KeyF',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowLeft',
  'ArrowUp',
  'ArrowDown',
  'ArrowRight'
]
window.addEventListener('keydown', (event) => {
  if (menu.open || sub.ending || event.ctrlKey || event.metaKey || event.altKey) return
  const code = event.code
  if (
    !moveKeys.includes(code) &&
    !['Space', 'Escape', 'KeyG', 'KeyM', 'KeyL', 'KeyE', 'KeyJ', 'KeyQ', 'KeyX', 'KeyB'].includes(code)
  )
    return
  event.preventDefault()
  if (event.repeat) return
  if (moveKeys.includes(code)) {
    started = true
    audio.listen()
    keys.add(code)
  } else action(code)
})
window.addEventListener('keyup', (event) => {
  keys.delete(event.code)
  if (event.code === 'KeyE' && sub.line) sub.line.held = false
})
for (const [id, key] of [
  ['rise', 'KeyR'],
  ['dive', 'KeyF'],
  ['pull', 'KeyE']
]) {
  const button = $(id)
  button.onpointerdown = (e) => {
    e.preventDefault()
    audio.listen()
    started = true
    button.setPointerCapture(e.pointerId)
    if (id === 'pull') press(sub, notify, audio.sound)
    else keys.add(key)
  }
  button.onlostpointercapture = () => {
    keys.delete(key)
    if (id === 'pull' && sub.line) sub.line.held = false
  }
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointerdown = (event) => {
  if (drag || sub.ending || sub.line) return
  audio.listen()
  started = true
  canvas.setPointerCapture(event.pointerId)
  drag = { orbit: event.button === 2, id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0 }
}
canvas.onpointermove = (event) => {
  if (!drag || drag.id !== event.pointerId) return
  const x = event.clientX - drag.x,
    y = event.clientY - drag.y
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
canvas.onlostpointercapture = (e) => {
  if (drag?.id === e.pointerId) drag = null
}
function controls() {
  const steering = drag && !drag.orbit
  return {
    rudder: steering
      ? drag.dx
      : Number(keys.has('KeyD') || keys.has('ArrowRight')) -
        Number(keys.has('KeyA') || keys.has('ArrowLeft')),
    throttle: steering
      ? -drag.dy
      : Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown')),
    ballast: Number(keys.has('KeyF')) - Number(keys.has('KeyR'))
  }
}

function guidance() {
  const goal = target()
  const angle = Math.atan2(goal.x - sub.x, sub.z - goal.z) - sub.heading
  const meters = distance(goal, sub),
    vertical = Math.round(goal.y - sub.y)
  $('log').textContent = c.secured.length + ' / 10 finds · ' + c.credits + ' cr'
  document.querySelector('#bearing i').style.left =
    50 + (Math.atan2(Math.sin(angle), Math.cos(angle)) * 49) / Math.PI + '%'
  $('course').classList.toggle('dock', !!goal.name)
  let label =
    goal.name ||
    (meters < 5 ? 'Winch' : echo(goal) > 0.04 ? 'Salvage' : meters < 42 ? 'Ping sonar' : 'Signal')
  if (Math.abs(vertical) > 2) label += (vertical > 0 ? ' ↓ ' : ' ↑ ') + Math.abs(vertical) + ' m'
  let text = label + ' · ' + Math.round(meters) + ' m'
  if (sub.blocked) text = 'Rise to clear the ridge'
  if (sub.y >= depthLimit() - 0.2 && (keys.has('KeyF') || sub.vy > 0)) text = 'Hull limit · Upgrade at a buoy'
  if (goal.name && sub.docked && goal === sub.checkpoint) {
    const next = salvage.find((a) => !a.collected)
    const i = buoys.indexOf(goal) - 1
    text = restored()
      ? 'The final switch'
      : i >= 0 && !c.active.includes(i) && c.secured.includes(relays[i].key)
        ? 'Activate transmitter'
        : next && next.y > depthLimit()
          ? 'Upgrade your pressure hull'
          : 'Open Transmissions'
  }
  $('destination').textContent = text
}
function lineDisplay(a) {
  $('line').hidden = !a
  document.body.classList.toggle('working', !!a)
  if (a) drawDial(a, sub.event)
}
function instruments() {
  guidance()
  scope()
  $('ping').disabled = !!sub.pulse && sub.time - sub.pulse.start < 2.4
  document.querySelector('#depth span').textContent = Math.round(sub.y)
  $('ticks').style.backgroundPositionY = -sub.y * 12 + 'px'
  $('battery').textContent = Math.ceil(sub.power) + '%'
  $('charge').classList.toggle('low', sub.power < reserve())
  $('cargo').textContent = sub.cargo.length + '/' + slots('hold')
  $('tank').textContent = sub.tank.length + '/' + slots('tank')
  const a = sub.line,
    f = sub.focus
  $('grab').hidden = !!a || sub.docked || !nearby()
  $('catch').hidden = !!a || !f || sub.docked
  $('berth').hidden = !sub.docked
  if (sub.docked) {
    const i = buoys.indexOf(sub.checkpoint) - 1
    document.querySelector('#berth span').textContent =
      i < 0 && restored()
        ? 'Final switch'
        : i >= 0 && !c.active.includes(i) && c.secured.includes(relays[i].key)
          ? 'Transmissions'
          : 'Open buoy'
  }
  $('reticle').hidden = $('catch').hidden
  if (f && !$('catch').hidden) {
    $('reticle').style.left = f.sx + '%'
    $('reticle').style.top = f.sy + '%'
    document.querySelector('#catch span').textContent = 'Fish · ' + f.species.name
  }
  $('actions').hidden = !!a
  lineDisplay(a)
  const cooldown = Math.max(0, Math.ceil(sub.decoyReady - sub.time))
  $('decoy').disabled = !!cooldown || sub.docked
  document.querySelector('#decoy span').textContent = cooldown ? cooldown + ' s' : 'Decoy'
  document.querySelector('#hull span').textContent = '▰'.repeat(sub.hull) + '▱'.repeat(3 - sub.hull)
  $('hull').classList.toggle('damaged', sub.hull < 3)
  document.body.classList.toggle('impact', sub.time - sub.hitAt < 0.45)
  const alert = sub.power < reserve() ? 'Low reserve · Follow the orange bearing' : warning
  $('warning').hidden = !alert
  $('warning').textContent = alert
  if (sub.time >= noticeEnd) $('notice').textContent = ''
}
function frame(now) {
  requestAnimationFrame(frame)
  if (menu.open) return
  const dt = Math.min(0.16, Math.max(0, (now - lastFrame) / 1000))
  lastFrame = now
  if (sub.ending) finale(dt)
  else if (started) {
    const input = controls(),
      n = Math.ceil(dt * 90)
    for (let i = 0; i < n; i++) step(dt / n, input, notify, audio.sound)
    audio.mix(sub, target())
  } else sub.time += dt
  render(dt, drag)
  instruments()
}
window.addEventListener('resize', () => {
  resize()
  render(0, drag)
})
resize()
notify(
  sub.docked
    ? 'Welcome back · Open the buoy to trade'
    : 'Restore the silent network · Follow the gold diamond'
)
requestAnimationFrame(frame)
