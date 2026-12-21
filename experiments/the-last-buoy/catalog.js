// The first 24 IDs are ordinary species. Save files and school layouts use these IDs.
export const regions = ['Kelp forest', 'The Sounding', 'The Trench']
const stock = [
  // name, shape, back, fins, scale, shoal size, value, behaviour
  ['Sardine', 'silver', '568bb5', 'b6dbdf', 0.49, 27, 8, 'Short, regular darts'],
  ['Mackerel', 'stripe', '238895', 'ffb847', 0.79, 17, 14, 'Two runs, then a rest'],
  ['Anchovy', 'needle', '729b95', 'e8c477', 0.43, 32, 7, 'Quick flicks in tight schools'],
  ['Red mullet', 'silver', 'c8504b', 'ffba74', 0.74, 8, 16, 'Digs in near the sand'],
  ['Golden wrasse', 'oval', 'e69029', '51d8ab', 1, 1, 28, 'Dashes through the kelp'],
  ['Pipefish', 'eel', '8faa40', 'ffca6a', 0.82, 1, 25, 'Hovers between blades'],
  ['Sea bass', 'bass', '406577', 'dad7a8', 1.22, 1, 34, 'A long, powerful first run'],
  ['Flounder', 'flat', '916d41', 'dbb975', 1.04, 1, 31, 'Lies flat against the bottom'],
  ['Herring', 'silver', '467392', 'b1dde9', 0.62, 22, 18, 'Turns with the whole school'],
  ['Rockfish', 'spine', 'dd5537', 'ff9b63', 0.96, 6, 29, 'Spiny fins rise before a run'],
  ['Moray eel', 'eel', '7d9956', 'd9bc6c', 1.52, 1, 52, 'Twists back toward the wreck'],
  ['Sunfish', 'disc', '588899', 'b9d9d4', 1.66, 1, 61, 'Heavy, deliberate pulls'],
  ['Pollock', 'stripe', '488176', 'f7d894', 0.92, 14, 23, 'Breaks formation in bursts'],
  ['Cod', 'bass', '9b834f', 'd2ba75', 1.25, 5, 33, 'Heads straight for the bottom'],
  ['Conger eel', 'eel', '65718e', 'c8c1ca', 1.78, 1, 47, 'Long runs with a sudden turn'],
  ['John Dory', 'spine', 'c6a34c', 'f9e499', 1.2, 1, 48, 'Pauses before the final run'],
  ['Lanternfish', 'silver', '2853ad', '5fffe2', 0.7, 24, 28, 'Pulses in loose schools'],
  ['Hatchetfish', 'oval', '417fa0', 'a4f3ff', 0.83, 14, 34, 'Rises in short steps'],
  ['Viperfish', 'needle', '464294', 'a1e8ff', 1.17, 1, 62, 'Strikes after going still'],
  ['Ghost angler', 'lure', '684885', 'ff89da', 1.38, 1, 85, 'Waits beneath a single light'],
  ['Gulper eel', 'eel', '403676', 'af80ff', 1.69, 1, 72, 'Coils before a long run'],
  ['Dragonfish', 'stripe', '823351', 'ff7957', 1.04, 4, 46, 'Flares red before darting'],
  ['Barreleye', 'oval', '2b9598', 'a4ff93', 0.98, 3, 53, 'Hangs nearly motionless'],
  ['Fangtooth', 'bass', '81405e', 'faad8d', 1.25, 1, 76, 'Two sharp pulls at the end']
]
export const fish = stock.map(([name, shape, back, fin, size, count, value, note], id) => ({
  id,
  name,
  shape,
  back: '#' + back,
  fin: '#' + fin,
  size,
  count,
  value,
  note,
  region: Math.floor(id / 8),
  strength: 0.2 + size * 0.26 + Math.floor(id / 8) * 0.09,
  base: id
}))
for (const [base, name, clue] of [
  [
    1,
    'Relay mackerel',
    'Its ribs flash twice, exactly one beat after Kelp transmits. The water carries a second signal.'
  ],
  [
    5,
    'Glass pipefish',
    'Every spine points toward the loose end of the research cable. Something cut it cleanly.'
  ],
  [10, 'Wire moray', 'A coil of copper shows through its skin. It has been nesting in the severed line.'],
  [9, 'Stamped rockfish', 'S–05. The number on its flank matches the spool from the second wreck.'],
  [16, 'Interval lanternfish', 'It lights up only between our pulses. The crew left those gaps to listen.'],
  [
    19,
    'Mirror angler',
    'The lure repeats our call in reverse. That requires a memory. Something down here remembers us.'
  ]
]) {
  const source = fish[base]
  fish.push({
    ...source,
    id: fish.length,
    name,
    clue,
    back: '#b778ff',
    fin: '#72fff4',
    size: source.size * 1.26,
    strength: source.strength + 0.1,
    value: source.value * 3,
    count: 1,
    note: 'Marked by a double pulse'
  })
}

export const equipment = [
  'Hydrophone',
  'Drift spool',
  'Pressure recorder',
  'Sample canister',
  'Severed cable',
  'Survey camera',
  'Oxygen bank',
  'Tow cable',
  'Black box',
  'Return beacon'
]
export const fieldNotes = [
  'A dent in the casing. Someone hit the mute switch with a wrench.',
  'The line is still wound tight. A strip of kelp is knotted around the free end.',
  'The gauge climbed twice with each ping. The second spike came from below.',
  'The glass is cloudy. A row of tiny scales clings to the inside.',
  'Both cuts angle inward. This cable was severed from the deck.',
  'The last frame shows the crew lowering every light into the water at once.',
  'The tank is full. No one planned to go back down.',
  'Someone tied a bell to the line. Its clapper is wrapped in tape.',
  'The final log survives beneath three minutes of static.',
  'Only one address remains in the beacon’s memory. Home.'
]
export const relays = [
  {
    key: 0,
    title: 'Kelp',
    log: 'The hydrophone is intact. The last crew disconnected it by hand. Bring the relay back online and listen for a double ping.'
  },
  {
    key: 4,
    title: 'Sounding',
    log: 'No corrosion at the break. We cut the cable ourselves. The reply gets closer with every call. We thought we were mapping the trench.'
  },
  {
    key: 8,
    title: 'Trench',
    log: 'Then we realised it was mapping us. We shut down every transmitter before it learned the way home. If you have restored them, the final switch is yours.'
  }
]
export const upgrades = {
  hull: ['Pressure hull', 'Depth limit', ['40 m', '70 m', '130 m'], [90, 180]],
  battery: ['Battery cells', 'Endurance', ['Standard', '+35%', '+70%'], [55, 120]],
  sonar: ['Sonar filter', 'Echo duration', ['6 s', '9 s', '12 s'], [36, 82]],
  rod: ['Reel clutch', 'Line tolerance', ['Standard', '+20%', '+40%'], [40, 95]],
  winch: ['Electric winch', 'Lift speed', ['Standard', '+15%', '+30%'], [44, 100]],
  tank: ['Fish tank', 'Fish capacity', [8, 12, 18], [28, 72]],
  hold: ['Salvage hold', 'Cargo slots', [3, 5, 7], [48, 100]]
}
