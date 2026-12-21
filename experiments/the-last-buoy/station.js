import {
  campaign as c,
  total,
  sell,
  purchase,
  titleOf,
  valueOf,
  slots,
  activate,
  restored,
  warning,
  saveKey
} from './campaign.js'
import { fish, upgrades, relays, regions, equipment, fieldNotes } from './catalog.js'
import { sub, home, buoys, salvage } from './ocean.js'
import { events, answer } from './signals.js'
import * as audio from './audio.js'

const menu = document.querySelector('dialog')
const tabs = ['Cargo', 'Workshop', 'Field journal', 'Transmissions']
const tips = {
  hull: 'Dive deeper and retrieve submerged gear.',
  battery: 'Go farther on one charge.',
  sonar: 'Keep the seabed visible after each ping.',
  rod: 'Give a fighting fish more line before it snaps.',
  winch: 'Faster pulls and a wider gold arc on the drum.',
  tank: 'Stay with a school for longer.',
  hold: 'Carry more between moorings.'
}
const headings = ['Home buoy', 'Kelp mooring', 'Sounding mooring', 'Trench mooring']
const label = (name, action, extra = '') =>
  '<button class="solid" data-action="' + action + '" ' + extra + '>' + name + '</button>'

// Small field-guide illustrations share the body proportions and colours of the fish.
function plate(f) {
  const long = f.shape === 'eel' || f.shape === 'needle'
  const h = long
    ? 6
    : f.shape === 'disc'
      ? 24
      : f.shape === 'flat'
        ? 5
        : ['oval', 'spine', 'lure'].includes(f.shape)
          ? 18
          : 12
  const w = long ? 42 : f.shape === 'disc' ? 22 : 33
  const body =
    'M' +
    (64 - w) +
    ' 32 Q56 ' +
    (32 - h * 2.1) +
    ' ' +
    (64 + w) +
    ' 31 Q69 ' +
    (32 + h * 2.2) +
    ' ' +
    (64 - w) +
    ' 32'
  const id = 'ink' + f.id
  return `<svg class="plate" viewBox="0 0 118 64" aria-hidden="true">
   <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${f.back}"/><stop offset=".52" stop-color="${f.back}"/><stop offset="1" stop-color="#f1e9cb"/></linearGradient></defs>
   <g fill="${f.fin}"><path d="M${68 - w} 32L${44 - w} 19l6 13-6 13Z"/>
   <path d="M44 28L62 ${Math.max(1, 18 - h)}L75 27ZM47 38l-2 11 23-11"/></g>
   <path d="${body}" fill="url(#${id})"/>
   <path d="M${65 - w} 32Q54 29 76 33" fill="none" stroke="#f2f0ca" opacity=".68"/>
   <path d="M70 32l-16 9 5-7" fill="${f.fin}"/>
   <circle cx="${54 + w}" cy="30" r="2.7" fill="#ffefb5"/><circle cx="${54 + w}" cy="30" r="1.65" fill="#0d2430"/>
   ${f.shape === 'lure' || f.clue ? '<path d="M68 22q18-29 30-9" fill="none" stroke="' + f.fin + '"/><circle fill="#97fffc" cx="98" cy="13" r="3"/>' : ''}
   </svg>`
}
function cargo() {
  const ids = [...new Set(c.stock)]
  const rows = ids.map((id) => {
    const f = fish[id],
      n = c.stock.filter((k) => k === id).length
    return `<div class="row">${f ? plate(f) : '<div class="instrument">◇</div>'}
      <div><b>${titleOf(id)} × ${n}</b><small>${f ? regions[f.region] : 'Salvage'} · ${valueOf(id)} cr each</small>
      <p>${f ? f.clue || f.note : fieldNotes[id - fish.length]}</p></div><strong>${valueOf(id) * n} cr</strong></div>`
  })
  return `<div class="between"><h3>Secured cargo</h3>${label('Sell All · ' + total() + ' cr', 'sell', total() ? '' : 'disabled')}</div>
  ${rows.join('') || '<p>Storage is empty. Bring fish and recovered equipment to any orange buoy.</p>'}
  <p>Onboard capacity · ${slots('hold')} instruments and ${slots('tank')} fish. Your locker is shared across all buoys.</p>`
}
function workshop() {
  return Object.entries(upgrades)
    .map(([key, [name, desc, levels, costs]]) => {
      const i = c.levels[key],
        cost = costs[i]
      return `<div class="row"><div><b>${name}</b> <span>${levels[i]}${cost ? ' → ' + levels[i + 1] : ''}</span>
    <p>${tips[key]}</p></div>${cost ? label(cost + ' cr', 'buy-' + key, c.credits < cost ? 'disabled' : '') : '<strong>Max</strong>'}</div>`
    })
    .join('')
}
function journal() {
  return (
    '<div class="between"><h3>Field journal</h3><strong>' +
    c.journal.length +
    ' / 30 caught</strong></div>' +
    regions
      .map(
        (name, i) =>
          '<small>' +
          name +
          '</small><div class="specimens">' +
          fish
            .filter((f) => f.region === i)
            .map((f) => {
              const known = c.journal.includes(f.id)
              return `<div class="entry ${known ? '' : 'unknown'}">${plate(f)}
        <b>${known ? f.name : f.clue ? 'Altered specimen' : 'Unidentified'}</b>
        <p>${known ? f.clue || f.note : f.clue ? 'Restore the local signal' : f.count > 1 ? 'School' : 'Solitary'}</p></div>`
            })
            .join('') +
          '</div>'
      )
      .join('') +
    '<h3>Salvage notes · ' +
    c.secured.length +
    ' / 10</h3>' +
    c.secured.map((id) => '<p><b>' + equipment[id] + '</b> · ' + fieldNotes[id] + '</p>').join('') +
    '<h3>Strange encounters · ' +
    c.sightings.length +
    ' / 8</h3>' +
    c.sightings.map((id) => '<p><b>' + events[id][0] + '</b> · ' + events[id][1] + '</p>').join('')
  )
}
function transmission(dock) {
  const ready = restored() && dock === 0
  return (
    (ready
      ? '<div class="prompt"><h3>The final switch</h3><p>All stations are listening. The crew left the choice to you.</p>' +
        label('Review the signal', 'choice') +
        '</div>'
      : '') +
    '<p>Restore the three research stations. Recover all ten instruments and return to Home buoy.</p>' +
    relays
      .map((r, i) => {
        const found = c.secured.includes(r.key),
          active = c.active.includes(i)
        return `<article><small>0${i + 1} / ${active ? 'On air' : 'Silent'}</small>
      <h3>${r.title}</h3><p>${found ? r.log : 'Recover the ' + equipment[r.key].toLowerCase() + ' near the wreck.'}</p>
      ${found && 'speechSynthesis' in window ? '<button class="listen" data-action="listen-' + i + '">▷ Listen to log</button>' : ''}
      ${found && !active ? (dock === i + 1 ? label('Activate transmitter', 'activate') : '<strong>Visit ' + headings[i + 1] + ' to activate</strong>') : ''}</article>`
      })
      .join('')
  )
}
function help() {
  return `<h3>The Silent Network</h3>
    <p>Restore the three silent stations. Follow the gold diamond to salvage and watch for bubbles. Approach a visible school slowly to fish. Orange buoys recharge your sub and secure your haul.</p>
    <p>Fish with Q. When the fish bites, hold E to reel. Release when it runs, then reel again. At a wreck, start the winch with E and press once as the pointer crosses the gold arc for each pull. On touchscreens, use the center of the dial.</p>
    <p>A decoy (G) sends a ticking lure off the beam. Listen for a change in the calls. It recharges in 32 seconds. Buoys repair all three hull plates for free. Lose the last one and the tow kicks in.</p>
    <p>Sell catches and equipment to afford a stronger hull. A tow costs everything still aboard. Your journal survives.</p>
    <dl><dt>Steer</dt><dd>WASD / Drag</dd><dt>Rise and dive</dt><dd>R / F</dd>
    <dt>Sonar and light</dt><dd>Space / L</dd><dt>Winch or dock</dt><dd>E</dd>
    <dt>Fish</dt><dd>Q</dd><dt>Work the line / Let go</dt><dd>E / X</dd><dt>Sound decoy</dt><dd>G</dd>
    <dt>Nearest buoy</dt><dd>B</dd><dt>Journal / Sound</dt><dd>J / M</dd>
    <dt>Orbit camera</dt><dd>Right drag</dd></dl>
    <p>Saved in this browser at each buoy. Continue from your last dock with secured cargo and recorded discoveries.</p>
    ${label('New campaign', 'reset')}`
}
export function station(clearInput, resume, notify, ending) {
  let voice
  function stopLog() {
    if (voice) window.speechSynthesis.cancel()
    voice = null
  }
  menu.addEventListener('close', stopLog)
  let tab
  function open(page = 'Help', message = '') {
    stopLog()
    clearInput()
    audio.silence(true)
    tab = page
    const dock = sub.docked ? buoys.indexOf(sub.checkpoint) : -1
    const atStation = dock >= 0
    const links = atStation ? tabs : tabs.slice(2)
    const content = {
      Help: help,
      Cargo: cargo,
      Workshop: workshop,
      'Field journal': journal,
      Transmissions: () => transmission(dock),
      Reset: () =>
        '<h3>Start again?</h3><p>This erases this campaign, including your journal and upgrades.</p>' +
        label('Erase save and restart', 'erase'),
      Choice:
        () => `<h3>The last recording</h3><blockquote>“We thought we were mapping the trench. Then we realised it was mapping us.”</blockquote>
        <p>The final pulse will give the signal a path to the surface. Both endings return here with your progress intact.</p>
        <div class="choices">${label('Shut down the network', 'off')}${label('Complete the transmission', 'send')}</div>`
    }
    menu.innerHTML = `<div class="between"><div><small>${atStation ? 'Moored · ' + c.credits + ' cr' : 'Dive paused · ' + c.credits + ' cr'}</small>
    <h2>${atStation ? headings[dock] : 'The Last Buoy'}</h2></div><button class="close" aria-label="Resume" data-action="resume">×</button></div>
    <div class="tabs">${[...links, 'Help'].map((t) => '<button data-action="' + t + '" aria-pressed="' + (tab === t) + '">' + t + '</button>').join('')}</div>
    <div class="pages">${warning ? '<p class="save-error">' + warning + '</p>' : ''}${message ? '<strong role="status">' + message + '</strong>' : ''}${content[page]()}</div>
    <footer class="between">${!atStation && !sub.line ? label(sub.returnMode ? 'Follow mission' : 'Plot nearest buoy', 'course') : '<span>' + c.secured.length + ' / ' + salvage.length + ' recovered</span>'}
    ${label(atStation ? 'Leave buoy' : 'Resume dive', 'resume')}</footer>`
    if (!menu.open) menu.showModal()
  }
  menu.onclick = (e) => {
    const action = e.target.closest('button')?.dataset.action
    if (!action) return
    const dock = buoys.indexOf(sub.checkpoint)
    if (action.startsWith('listen-')) {
      if (voice) {
        stopLog()
        return open(tab)
      }
      const i = Number(action.slice(-1))
      voice = new SpeechSynthesisUtterance(relays[i].log)
      voice.lang = 'en-US'
      voice.rate = 0.91
      e.target.textContent = 'Stop playback'
      const current = voice
      const done = () => {
        if (voice === current) {
          voice = null
          e.target.textContent = '▷ Listen to log'
        }
      }
      voice.onend = done
      voice.onerror = () => {
        if (voice === current) {
          voice = null
          e.target.textContent = 'Audio unavailable'
        }
      }
      window.speechSynthesis.speak(voice)
      return
    }
    stopLog()
    if (action === 'resume') return resume()
    if (action === 'course') {
      sub.returnMode = !sub.returnMode
      return resume()
    }
    if (action === 'reset') return open('Reset')
    if (action === 'erase') {
      try {
        localStorage.removeItem(saveKey)
      } catch {
        return open('Help', 'Storage is unavailable')
      }
      location.reload()
      return
    }
    if (tabs.includes(action) || action === 'Help') return open(action)
    if (!sub.docked) return
    if (action === 'sell') return open('Cargo', 'Sold for ' + sell() + ' cr')
    if (action.startsWith('buy-')) {
      const key = action.slice(4)
      if (purchase(key)) open('Workshop', upgrades[key][0] + ' upgraded')
    }
    if (action === 'activate' && activate(dock)) {
      resume()
      answer(sub, dock - 1, audio.sound)
      notify('Transmitter online · A second pulse returns')
    }
    if (restored() && sub.checkpoint === home) {
      if (action === 'choice') open('Choice')
      if (action === 'send' || action === 'off') {
        resume()
        ending(action)
      }
    }
  }
  menu.oncancel = (e) => {
    e.preventDefault()
    resume()
  }
  return open
}
