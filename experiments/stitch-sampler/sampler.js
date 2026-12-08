(() => {
  'use strict';
  const svgNS = 'http://www.w3.org/2000/svg';
  const work = document.querySelector('#work');
  const picker = document.querySelector('#picker');
  const toggle = document.querySelector('#toggle');
  const playIcon = document.querySelector('#play-icon');
  const progress = document.querySelector('#progress');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = value => Math.max(0, Math.min(1, value));
  function ease(value) {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  }
  function svg(tag, attrs, parent) {
    const node = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    parent.append(node);
    return node;
  }
  function pathData(points) {
    return 'M' + points[0].join(' ') + ' C' + points.slice(1).map(p => p.join(' ')).join(' ');
  }
  function thread(parent, color) {
    const group = svg('g', { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, parent);
    const layers = [
      { stroke: '#685037', opacity: .24, 'stroke-width': 5.8, transform: 'translate(.4 1.6)' },
      { stroke: color, 'stroke-width': 5.2 },
      { stroke: '#fff3d1', opacity: .34, 'stroke-width': 1.3, transform: 'translate(0 -.9)' },
      { stroke: '#fff1ce', opacity: .45, 'stroke-width': 2.7, 'stroke-dasharray': '.6 4.6' }
    ].map(style => svg('path', style, group));
    return {
      group,
      draw(points) {
        const d = pathData(points);
        for (const layer of layers) layer.setAttribute('d', d);
      }
    };
  }
  function clothEdge(parent) {
    const edge = svg('g', { 'aria-hidden': true }, parent);
    const shape = 'M2 -28Q148 -31 298 -28L298 15Q180 17 2 15Z';
    svg('path', { d: shape, fill: '#89734e', opacity: .25, transform: 'translate(0 3)' }, edge);
    svg('path', { d: shape, fill: '#e0ceab' }, edge);
    svg('path', { d: shape, fill: 'url(#weave)' }, edge);
    svg('path', { d: 'M2 16Q155 18 298 16', fill: 'none', stroke: '#b79d73',
      'stroke-width': 4, 'stroke-dasharray': '1 2.3' }, edge);
  }
  function createNeedle(parent) {
    const needle = svg('g', {}, parent);
    // The cutout is the eye. Local coordinates place the sharp tip at (0,0).
    svg('path', {
      d: 'M0 0Q-11 -1.4 -46 -2.5Q-53 -2.5 -53 0Q-53 2.5 -46 2.5Q-11 1.4 0 0Z M-50 0a2.7 .95 0 1 0 5.4 0a2.7 .95 0 1 0 -5.4 0Z',
      fill: 'url(#steel)', 'fill-rule': 'evenodd', stroke: '#676b60', 'stroke-width': .55
    }, needle);
    return needle;
  }

  const buttons = stitchPatterns.map((pattern, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sample';
    const label = document.createElement('span');
    label.className = 'sample-name';
    label.textContent = pattern.name;
    button.append(label);
    const preview = svg('svg', { class: 'swatch', viewBox: '0 -38 300 76', 'aria-hidden': true }, button);
    if (pattern.edge) clothEdge(preview);
    for (const step of pattern.steps) thread(preview, pattern.color).draw(step.points);
    button.addEventListener('click', () => select(index));
    picker.append(button);
    return button;
  });

  let pattern, stitches, moving, tail, needle;
  let elapsed = 0, duration = 0, lastTime = null, frame = 0, laid = 0;
  let playing = false;

  // A needle pose also gives the position of its eye, where the loose floss ends.
  function positionNeedle(x, y, angle, exposure) {
    const size = clamp(exposure);
    needle.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + angle + ') scale(' + size + ')');
    const radians = angle * Math.PI / 180;
    return [x - 47.3 * size * Math.cos(radians), y - 47.3 * size * Math.sin(radians)];
  }
  function drawOperation(step, t) {
    const points = step.points;
    const [startX, startY] = points[0];
    const [endX, endY] = points.at(-1);
    const travel = ease((t - .17) / .43);
    const exposure = ease(t / .17) * (1 - ease((t - .57) / .19));
    const lift = Math.sin(travel * Math.PI);
    const backwards = endX < startX;
    const direction = backwards ? -1 : 1;
    const angle = backwards ? 230 - 85 * travel : -50 + 85 * travel;
    // The tip comes through first. Its eye clears the hole, then swings over
    // the cloth as the hand turns the point down for the next insertion.
    const rise = ease(t / .17) * (1 - travel);
    const eye = positionNeedle(startX + (endX - startX) * travel + direction * 30.4 * rise,
      startY + (endY - startY) * travel - 36.2 * rise - lift * 14, angle, exposure);

    const expansion = ease(t / .56);
    const tension = 1 - ease((t - .71) / .27);
    const dx = eye[0] - (startX + (endX - startX) * expansion);
    const dy = eye[1] - (startY + (endY - startY) * expansion);
    moving.draw(points.map(([x, y], i) => {
      const u = i / (points.length - 1);
      const bow = Math.sin(Math.PI * u);
      const loose = step.loose?.[i] || [(backwards ? -1 : 1) * 16 * bow, -35 * bow];
      return [
        startX + (x - startX) * expansion + dx * u + loose[0] * tension * expansion,
        startY + (y - startY) * expansion + dy * u + loose[1] * tension * expansion
      ];
    }));

    // For caught loops the needle resurfaces inside the opening before it cinches.
    const catching = step.catchPoint && t > .71;
    tail.group.style.display = catching ? '' : 'none';
    if (catching) {
      const [x, y] = step.catchPoint;
      const pull = ease((t - .71) / .17);
      const handoff = 1 - ease((t - .91) / .09);
      const reach = pull * handoff;
      const end = positionNeedle(x + 19 * reach, y - 10 * reach, -32, reach * .8);
      tail.draw([[x, y], [x - 6 * reach, y - 2 * reach], [end[0] - 5 * reach, end[1] + 7 * reach], end]);
    }
  }
  function render() {
    const count = Math.min(Math.floor(elapsed / pattern.ms), stitches.length);
    while (laid < count) stitches[laid++].group.style.display = '';
    while (laid > count) stitches[--laid].group.style.display = 'none';
    const done = count === stitches.length;
    moving.group.style.display = done ? 'none' : '';
    needle.style.display = done ? 'none' : '';
    if (done) tail.group.style.display = 'none';
    else drawOperation(pattern.steps[count], (elapsed % pattern.ms) / pattern.ms);
    progress.style.transform = 'scaleX(' + elapsed / duration + ')';
  }
  function updateControls() {
    const done = elapsed >= duration;
    toggle.querySelector('span').textContent = playing ? 'Pause' : done ? 'Play' : 'Resume';
    playIcon.setAttribute('d', playing ? 'M5 4h3v12H5z M12 4h3v12h-3z' : 'M6 3l11 7-11 7z');
  }
  function stop() {
    cancelAnimationFrame(frame);
    lastTime = null;
    playing = false;
  }
  function tick(now) {
    if (lastTime !== null) elapsed = Math.min(duration, elapsed + now - lastTime);
    lastTime = now;
    render();
    if (elapsed >= duration) {
      stop();
      updateControls();
    } else frame = requestAnimationFrame(tick);
  }
  function play(restart) {
    stop();
    if (restart) elapsed = 0;
    render();
    playing = true;
    updateControls();
    frame = requestAnimationFrame(tick);
  }
  function select(index) {
    stop();
    pattern = stitchPatterns[index];
    duration = pattern.ms * pattern.steps.length;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
    document.querySelector('#stitch-name').textContent = pattern.name;
    document.querySelector('#description').textContent = pattern.description;
    work.replaceChildren();
    if (pattern.edge) clothEdge(work);
    stitches = pattern.steps.map(step => {
      const stitch = thread(work, pattern.color);
      stitch.draw(step.points);
      stitch.group.style.display = 'none';
      return stitch;
    });
    laid = 0;
    moving = thread(work, pattern.color);
    tail = thread(work, pattern.color);
    needle = createNeedle(work);
    if (motion.matches) finish();
    else play(true);
  }
  function finish() {
    stop();
    elapsed = duration;
    render();
    updateControls();
  }
  toggle.addEventListener('click', () => {
    if (playing) {
      stop();
      updateControls();
    } else play(elapsed >= duration);
  });
  document.querySelector('#replay').addEventListener('click', () => play(true));
  motion.addEventListener('change', () => { if (motion.matches) finish(); });
  document.addEventListener('visibilitychange', () => { lastTime = null; });
  select(0);
})();
