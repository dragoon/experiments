import { equipment, fish, relays, upgrades } from './catalog.js'

export const saveKey = 'last-buoy.network.v1'
export function fresh() {
  return {
    dock: -1,
    credits: 0,
    levels: Object.fromEntries(Object.keys(upgrades).map((k) => [k, 0])),
    secured: [],
    journal: [],
    stock: [],
    active: [],
    sightings: []
  }
}
export function readSave(storage) {
  const raw = storage.getItem(saveKey)
  if (!raw) return fresh()
  const data = JSON.parse(raw)
  if (
    !data ||
    !Number.isInteger(data.dock) ||
    data.dock < -1 ||
    data.dock > 3 ||
    !Number.isSafeInteger(data.credits) ||
    data.credits < 0 ||
    !Object.keys(upgrades).every((key) => [0, 1, 2].includes(data.levels?.[key]))
  )
    throw Error('Invalid campaign')
  for (const [key, size] of Object.entries({ journal: fish.length, secured: 10, active: 3, sightings: 8 })) {
    if (
      !Array.isArray(data[key]) ||
      new Set(data[key]).size !== data[key].length ||
      !data[key].every((i) => Number.isInteger(i) && i >= 0 && i < size)
    )
      throw Error('Invalid campaign records')
  }
  if (!Array.isArray(data.stock) || !data.stock.every((i) => Number.isInteger(i) && i >= 0 && i < 40))
    throw Error('Invalid cargo')
  if (data.dock > data.levels.hull + 1) throw Error('Invalid checkpoint depth')
  if (!data.active.every((i) => data.secured.includes(relays[i].key)))
    throw Error('Missing station equipment')
  return data
}

let storage
export let campaign = fresh()
export let warning = ''
try {
  storage = typeof window !== 'undefined' ? window.localStorage : null
  if (storage) campaign = readSave(storage)
} catch {
  storage = null
  warning = 'Save unavailable · This dive is temporary'
}
export function save() {
  if (!storage) return
  try {
    storage.setItem(saveKey, JSON.stringify(campaign))
    warning = ''
  } catch {
    warning = 'Storage full · Progress unsaved'
  }
}

export const depthLimit = () => [40, 70, 130][campaign.levels.hull]
export const slots = (key) => upgrades[key][2][campaign.levels[key]]
export const restored = () => campaign.secured.length === equipment.length && campaign.active.length === 3
export const titleOf = (id) => (id < fish.length ? fish[id].name : equipment[id - fish.length])
export const valueOf = (id) =>
  id < fish.length ? fish[id].value : 30 + 10 * Math.floor((id - fish.length) / 3)
export const total = () => campaign.stock.reduce((v, id) => v + valueOf(id), 0)

export function record(field, id) {
  if (!campaign[field].includes(id)) {
    campaign[field].push(id)
    save()
  }
}
export function unload(sub, dock) {
  campaign.dock = dock
  for (const item of sub.cargo) {
    if (campaign.secured.includes(item.id)) continue
    campaign.secured.push(item.id)
    campaign.stock.push(fish.length + item.id)
  }
  campaign.stock.push(...sub.tank)
  sub.tank.length = sub.cargo.length = 0
  save()
}
export function sell() {
  const amount = total()
  campaign.credits += amount
  campaign.stock.length = 0
  save()
  return amount
}
export function purchase(key) {
  const cost = upgrades[key]?.[3][campaign.levels[key]]
  if (!(cost <= campaign.credits)) return false
  campaign.credits -= cost
  campaign.levels[key]++
  save()
  return true
}
export function activate(dock) {
  const i = dock - 1
  if (!relays[i] || campaign.active.includes(i) || !campaign.secured.includes(relays[i].key)) return false
  record('active', i)
  return true
}
