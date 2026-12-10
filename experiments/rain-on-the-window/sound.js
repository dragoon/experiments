(() => {
  const button = document.querySelector('#sound');
  const Audio = window.AudioContext || window.webkitAudioContext;
  let audio;

  function prepareRain(context) {
    const rate = context.sampleRate;
    const buffer = context.createBuffer(2, rate * 9, rate);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const samples = buffer.getChannelData(channel);
      let slow = 0, fast = 0;
      for (let i = 0; i < samples.length; i++) {
        const noise = Math.random() * 2 - 1;
        slow += .025 * (noise - slow);
        fast += .34 * (noise - fast);
        const swell = .85 + .15 * Math.sin(2 * Math.PI * i / samples.length);
        samples[i] = (.55 * slow + .17 * fast + .018 * noise) * swell;
      }
      // Short, damped taps give the continuous wash a close, glassy patter.
      for (let drop = 0; drop < 260; drop++) {
        const start = Math.floor(Math.random() * samples.length);
        const pitch = 540 + Math.random() * 1900;
        const strength = .018 + Math.random() * .08;
        const decay = .007 + Math.random() * .016;
        for (let j = 0; j < rate * decay * 5; j++) {
          const t = j / rate;
          const envelope = Math.min(1, t / .0015) * Math.exp(-t / decay);
          const tap = .65 * Math.sin(2 * Math.PI * pitch * t) + .35 * (Math.random() * 2 - 1);
          samples[(start + j) % samples.length] += tap * strength * envelope;
        }
      }
    }
    const rain = context.createBufferSource();
    rain.buffer = buffer;
    rain.loop = true;
    rain.connect(context.destination);
    rain.start();
  }

  function update() {
    const playing = audio?.state === 'running';
    button.setAttribute('aria-pressed', String(playing));
    button.querySelector('span').textContent = playing ? 'Sound on' : 'Sound off';
  }

  if (!Audio) {
    button.hidden = true;
    return;
  }
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      if (!audio) {
        audio = new Audio();
        audio.addEventListener('statechange', update);
        prepareRain(audio);
        await audio.resume();
      } else if (audio.state === 'running') {
        await audio.suspend();
      } else {
        await audio.resume();
      }
      update();
    } catch {
      button.setAttribute('aria-pressed', 'false');
      button.querySelector('span').textContent = 'Retry sound';
    } finally {
      button.disabled = false;
    }
  });
})();
