import { buoys, echo, obstruction, target, range, salvage, sub } from './ocean.js'

import { campaign } from './campaign.js'

const chart = document.querySelector('#scope')
chart.width = chart.height = 380
const ctx = chart.getContext('2d')
ctx.setTransform(2, 0, 0, 2, 190, 190)

function ring(x, y, r, color, fill = false) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 2 * Math.PI)
  if (fill) {
    ctx.fillStyle = color
    ctx.fill()
  } else {
    ctx.strokeStyle = color
    ctx.stroke()
  }
}

export function scope() {
  ctx.clearRect(-95, -95, 190, 190)
  ring(0, 0, 88, '#031818b8', true)
  ring(0, 0, 88, '#97d2c36b')
  ctx.save()
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = i % 5 ? '#caffe854' : '#caffe89e'
    ctx.fillRect(-0.5, -85, 1, i % 5 ? 2 : 5)
    ctx.rotate(Math.PI / 30)
  }
  ctx.restore()
  ctx.fillStyle = '#7defc637'
  ctx.fillRect(-range, -0.5, 150, 1)
  ctx.fillRect(-0.5, -range, 1, 150)
  for (const r of [25, 50, range]) ring(0, 0, r, '#7defc644')
  ctx.save()
  ctx.clip()
  ctx.rotate(-sub.heading)
  ctx.translate(-sub.x, -sub.z)
  // Return signals and contacts sit behind the trustworthy navigation layer.
  if (sub.reply) {
    ctx.setLineDash([4, 5])
    const radius = ((sub.time - sub.reply.start) % 3) * 24
    ring(sub.x, sub.z, radius, '#e6bfff')
    ring(sub.x, sub.z, radius + 4, '#ca92ff')
    ctx.setLineDash([])
  }
  if (sub.event) {
    const e = sub.event
    if (e.id !== 1 && e.id !== 3 && (e.phase === 'wind' || e.phase === 'strike' || echo(e) > 0.05)) {
      ring(e.x, e.z, 6 + 3 * Math.sin(6 * e.age), e.phase === 'watch' ? '#bfd5cb' : '#ff9677')
    }
  }
  if (sub.decoy) {
    const d = sub.decoy
    ring(d.x, d.z, 2, '#a9ffff', true)
    ring(d.x, d.z, 3 + ((sub.time - d.start) % 1.2) * 9, '#a9ffffaa')
  }
  for (const i of campaign.active) {
    const b = buoys[i + 1]
    ring(b.x, b.z, 5 + (sub.time % 3) * 3, '#98ddccaa')
  }
  const pulse = sub.pulse
  if (pulse) {
    ring(pulse.x, pulse.z, (sub.time - pulse.start) * 35, '#83f6cfbd')
    for (let x = Math.floor(pulse.x - range); x <= pulse.x + range; x += 3) {
      for (let z = Math.floor(pulse.z - range); z <= pulse.z + range; z += 3) {
        const y = obstruction(x, z)
        const intensity = echo({ x, y, z })
        if (intensity <= 0) continue
        ctx.globalAlpha = intensity * Math.max(0.08, Math.min(0.85, 1 - (y - sub.y) / 20))
        ctx.fillStyle = y < sub.y + 2 ? '#55b798' : '#6bdfbd'
        ctx.fillRect(x, z, 2, 2)
      }
    }
  }
  if (sub.interference > sub.time) {
    ctx.save()
    ctx.translate(sub.x, sub.z)
    ctx.globalAlpha = 0.43
    for (let i = 0; i < 19; i++) {
      const a = i * 2.4 + Math.sin(sub.time * 23 + i) * 0.24
      const r = (i * 19 + sub.time * 33) % 75
      ctx.beginPath()
      ctx.arc(0, 0, r, a, a + 0.55)
      ctx.strokeStyle = i % 3 ? '#bdbdfc' : '#59ffea'
      ctx.stroke()
    }
    ctx.restore()
  }
  for (const item of salvage) {
    if (item.collected) continue
    ctx.globalAlpha = Math.sqrt(echo(item))
    ring(item.x, item.z, 3.3, '#ffe49d', true)
  }
  ctx.globalAlpha = 1
  const goal = target()
  for (const item of [...buoys, goal]) {
    const dx = item.x - sub.x
    const dz = item.z - sub.z
    const d = Math.hypot(dx, dz)
    if (item !== goal && d > range) continue
    const ratio = Math.min(1, 68 / d)
    const color = item.name ? '#ff8958' : '#ffe49d'
    if (item === goal) ring(dx * ratio, dz * ratio, 6 + Math.sin(sub.time * 3), color)
    ring(dx * ratio, dz * ratio, 3, color, true)
  }
  ctx.restore()
  ctx.fillStyle = '#ebfffc'
  ctx.beginPath()
  ctx.moveTo(0, -6)
  ctx.lineTo(4, 4)
  ctx.lineTo(0, 2)
  ctx.lineTo(-4, 4)
  ctx.fill()
}
