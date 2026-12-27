// Three individual typebar impacts in one mono WAV. All offsets are seconds.
const strikes = fetch('strikes.wav').then(r => r.arrayBuffer()).catch(() => null);
let context, samples, output, noise, previous = 0;
let muted = false;
let nextImpact = 0;

export function enableSound() {
  try {
    if (!context) {
      context = new AudioContext({ latencyHint: 'interactive' });
      output = context.createGain();
      output.gain.value = muted ? 0 : .75;
      output.connect(context.destination);
      noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      strikes.then(bytes => bytes && context.decodeAudioData(bytes))
        .then(buffer => { samples = buffer; }).catch(() => {});
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  } catch { /* The physical keyboard remains usable without audio. */ }
}

export function mute(value) {
  muted = value;
  if (output) output.gain.setTargetAtTime(value ? 0 : .75, context.currentTime, .005);
}

function envelope(node, start, gain, duration) {
  const amp = context.createGain();
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(.0001, start + duration);
  node.connect(amp).connect(output);
}

function ring(time, frequency, volume, length) {
  const sine = context.createOscillator();
  sine.frequency.value = frequency;
  envelope(sine, time, volume, length);
  sine.start(time);
  sine.stop(time + length);
}

function friction(time, freq, volume, length) {
  const air = context.createBufferSource();
  air.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  air.connect(filter);
  envelope(filter, time, volume, length);
  air.start(time, Math.random() * .2, length);
}

export function sound(kind, duration = 0) {
  if (muted || !output) return;
  const now = context.currentTime;
  if (kind === 'bell') {
    ring(now, 1847, .075, .86);
    ring(now, 1861, .04, .66);
    ring(now, 4290, .032, .25);
  } else if (kind === 'return') {
    friction(now, 850, .21, duration * 1.6);
    for (let t = .012; t < duration; t += .014) {
      friction(now + t, 1600 + t * 2400, .075, .024);
    }
    ring(now + duration, 135, .13, .1);
    friction(now + duration, 570, .65, .11);
    friction(now + duration + .013, 2500, .2, .07);
  } else if (kind === 'step') {
    friction(now, 3500, .095, .045);
    ring(now, 1100, .025, .03);
  } else if (kind === 'space') {
    ring(now, 225, .11, .08);
    friction(now, 490, .54, .09);
    friction(now + .018, 1800, .14, .055);
  } else if (kind === 'back') {
    for (const t of [0, .012, .023]) friction(now + t, 1760, .18, .031);
  } else if (samples) {
    previous = (previous + 1 + Math.floor(Math.random() * 2)) % 3;
    const source = context.createBufferSource();
    source.buffer = samples;
    source.playbackRate.value = (.96 + Math.random() * .08) * (kind === 'correct' ? .82 : 1);
    source.connect(output);
    // Late frames can deliver several queued strikes at once. Separate the transients.
    const when = Math.max(now, nextImpact);
    source.start(when, previous * .3, .3);
    nextImpact = when + .027;
  } else {
    friction(now, 1400, .4, .07);
    ring(now, 320, .14, .065);
  }
}
