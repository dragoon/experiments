(() => {
  const pane = document.querySelector('#pane');
  const fog = document.querySelector('#fog').getContext('2d');
  const beads = document.querySelector('#beads').getContext('2d');
  const runnels = document.querySelector('#runnels').getContext('2d');
  const cleared = document.createElement('canvas').getContext('2d');
  const mist = new Image();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const brush = document.createElement('canvas');
  brush.width = brush.height = 100;
  const tip = brush.getContext('2d');
  const softness = tip.createRadialGradient(50, 50, 0, 50, 50, 50);
  softness.addColorStop(0, '#000');
  softness.addColorStop(.70, '#000');
  softness.addColorStop(1, 'transparent');
  tip.fillStyle = softness;
  tip.fillRect(0, 0, 100, 100);

  let width, height, ratio, sceneScale, sceneX, sceneY;
  let runners = [];
  let animation, lastFrame, pointer = null, lastPoint;
  let keyboard = { x: .65, y: .45 };

  function refog() {
    fog.globalCompositeOperation = 'source-over';
    fog.drawImage(mist, sceneX, sceneY, mist.width * sceneScale, mist.height * sceneScale);
    fog.globalCompositeOperation = 'destination-out';
    fog.drawImage(cleared.canvas, 0, 0, width, height);
  }

  // The inverted street in each bead picks up the colour of its own surroundings.
  function droplet(ctx, x, y, radius, stretch, lean) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean);
    ctx.scale(radius, radius * stretch);
    ctx.beginPath();
    ctx.moveTo(-.08, -1.12);
    ctx.bezierCurveTo(.49, -1.18, .93, -.46, .96, .14);
    ctx.bezierCurveTo(1.03, 1.07, -.35, 1.34, -.82, .67);
    ctx.bezierCurveTo(-1.17, .19, -.83, -.91, -.08, -1.12);
    ctx.closePath();
    ctx.fillStyle = 'rgba(4,13,18,.65)';
    ctx.fill();
    ctx.clip();
    const sample = 44 + radius * 8;
    ctx.save();
    ctx.rotate(Math.PI);
    ctx.drawImage(mist, (x - sceneX) / sceneScale - sample / 2, (y - sceneY) / sceneScale - sample / 2, sample, sample, -1, -1.25, 2, 2.5);
    ctx.restore();
    const rim = ctx.createLinearGradient(-.2, -1, .25, 1);
    rim.addColorStop(0, 'rgba(229,246,250,.46)');
    rim.addColorStop(.2, 'rgba(3,11,16,.40)');
    rim.addColorStop(.62, 'rgba(0,6,9,.35)');
    rim.addColorStop(.87, 'rgba(229,241,233,.52)');
    rim.addColorStop(1, 'rgba(10,18,21,.65)');
    ctx.fillStyle = rim;
    ctx.fillRect(-1.2, -1.25, 2.4, 2.5);
    ctx.restore();
  }

  function makeRunner() {
    return { x: Math.random() * width, y: Math.random() * height, speed: 13 + Math.random() * 34, phase: Math.random() * 6, size: 1.6 + Math.random() * 1.4 };
  }

  function resize() {
    if (!mist.naturalWidth) return;
    const previous = document.createElement('canvas');
    previous.width = cleared.canvas.width;
    previous.height = cleared.canvas.height;
    previous.getContext('2d').drawImage(cleared.canvas, 0, 0);
    width = pane.clientWidth;
    height = pane.clientHeight;
    ratio = Math.min(devicePixelRatio || 1, 2);
    for (const ctx of [fog, beads, runnels, cleared]) {
      ctx.canvas.width = Math.round(width * ratio);
      ctx.canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    cleared.drawImage(previous, 0, 0, width, height);
    sceneScale = Math.max(width / mist.width, height / mist.height);
    sceneX = (width - mist.width * sceneScale) * .65;
    sceneY = (height - mist.height * sceneScale) / 2;
    refog();
    const count = Math.min(6400, width * height / 205);
    for (let i = 0; i < count; i++) {
      const size = .32 + Math.pow(Math.random(), 4) * 3.2;
      droplet(beads, Math.random() * width, Math.random() * height, size, 1 + Math.random() * .5, Math.random() * .55 - .275);
    }
    runners = Array.from({ length: Math.ceil(width / 67) }, makeRunner);
    startRain();
  }

  function frame(time) {
    if (time - lastFrame >= 40) {
      const dt = Math.min((time - lastFrame) / 1000, .1);
      lastFrame = time;
      runnels.clearRect(0, 0, width, height);
      for (const drop of runners) {
        drop.y += dt * drop.speed * (.8 + .6 * Math.sin(drop.y / 34 + drop.phase));
        if (drop.y > height + 60) Object.assign(drop, makeRunner(), { y: -5 });
        const x = drop.x + 1.6 * Math.sin(drop.y / 19 + drop.phase);
        const tail = Math.min(45, drop.speed);
        const trail = runnels.createLinearGradient(0, drop.y - tail, 0, drop.y);
        trail.addColorStop(0, 'rgba(171,193,193,0)');
        trail.addColorStop(1, 'rgba(177,196,194,.29)');
        runnels.strokeStyle = trail;
        runnels.lineWidth = drop.size * .8;
        runnels.beginPath();
        runnels.moveTo(drop.x, drop.y - tail);
        runnels.quadraticCurveTo(drop.x - 1, drop.y - 12, x, drop.y);
        runnels.stroke();
        droplet(runnels, x, drop.y, drop.size, 1.65, 0);
      }
    }
    animation = requestAnimationFrame(frame);
  }

  function startRain() {
    cancelAnimationFrame(animation);
    if (width && !document.hidden && !reducedMotion.matches) {
      lastFrame = performance.now();
      animation = requestAnimationFrame(frame);
    }
  }

  function wipe(from, to) {
    if (!width) return;
    const radius = Math.max(28, Math.min(58, width * .052));
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / (radius * .3)));
    for (let i = 1; i <= steps; i++) {
      const x = from.x + (to.x - from.x) * i / steps - radius;
      const y = from.y + (to.y - from.y) * i / steps - radius;
      for (const ctx of [fog, cleared]) ctx.drawImage(brush, x, y, radius * 2, radius * 2);
    }
  }

  function point(event) {
    const bounds = pane.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  pane.addEventListener('pointerdown', event => {
    if (pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    pane.setPointerCapture(pointer);
    lastPoint = point(event);
    wipe(lastPoint, lastPoint);
  });
  pane.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer) return;
    const next = point(event);
    wipe(lastPoint, next);
    lastPoint = next;
  });
  pane.addEventListener('lostpointercapture', () => { pointer = null; });
  pane.addEventListener('keydown', event => {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction || !width) return;
    event.preventDefault();
    const from = { x: width * keyboard.x, y: height * keyboard.y };
    const to = { x: Math.min(width, Math.max(0, from.x + direction[0] * 30)), y: Math.min(height, Math.max(0, from.y + direction[1] * 30)) };
    wipe(from, to);
    keyboard = { x: to.x / width, y: to.y / height };
  });
  document.querySelector('#reset').addEventListener('click', () => {
    if (!width) return;
    cleared.clearRect(0, 0, width, height);
    refog();
  });
  reducedMotion.addEventListener('change', startRain);
  document.addEventListener('visibilitychange', startRain);
  new ResizeObserver(resize).observe(pane);
  mist.onload = resize;
  mist.src = 'condensation.webp';
})();
