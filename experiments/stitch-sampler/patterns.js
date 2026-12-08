// Each operation lays one continuous length of floss. The sampler and hoop
// both read these Bézier points in sewing order, including the return pass.
const stitchPatterns = (() => {
  const range = (length, build) => Array.from({ length }, (_, i) => build(i));
  function strand(x, y, endX, endY, lift = 1.4) {
    return { points: [
      [x, y], [x + (endX - x) * .32, y + (endY - y) * .32 - lift],
      [x + (endX - x) * .7, y + (endY - y) * .7 - lift], [endX, endY]
    ] };
  }

  const crosses = range(8, i => strand(12 + 35 * i, 14, 39 + 35 * i, -14))
    .concat(range(8, i => strand(284 - 35 * i, 14, 257 - 35 * i, -14)));

  const chains = range(9, i => {
    const x = 8 + i * 31;
    return {
      points: [[x, 0], [x + 14, -16], [x + 34, -12], [x + 34, 0],
        [x + 34, 12], [x + 14, 16], [x + 1, .6]],
      catchPoint: [x + 31, 0],
      loose: [[0, 0], [-2, -18], [12, -21], [14, -3],
        [12, 16], [-2, 16], [0, 0]]
    };
  });
  // A short anchoring stitch secures the last link.
  chains.push(strand(288, 0, 296, 0));

  const blanket = range(9, i => {
    const x = 10 + i * 31;
    return {
      points: [[x, 15], [x + 10, 17], [x + 26, 18], [x + 31, 15],
        [x + 33, 10], [x + 31, -8], [x + 31, -18]],
      catchPoint: [x + 31, 15],
      loose: [[0, 0], [-3, 17], [12, 22], [17, 13],
        [19, 5], [13, -9], [0, 0]]
    };
  });

  const satin = range(39, i => {
    const t = (i + .25) / 39;
    const centerX = 66 + 168 * t;
    const centerY = 16 - 32 * t;
    const halfWidth = 30 * Math.sin(Math.PI * t) ** .85;
    return strand(centerX - halfWidth * .44, centerY - halfWidth,
      centerX + halfWidth * .44, centerY + halfWidth, 1.8);
  });

  return [
    { name: 'Running stitch', color: '#ac4f43', description: 'Short, even dashes travel across the linen.',
      ms: 1000, steps: range(8, i => strand(9 + i * 37, 0, 32 + i * 37, 0)) },
    { name: 'Backstitch', color: '#536c86', description: 'The needle steps back to close each gap in the line.',
      ms: 1050, steps: range(9, i => strand(38 + i * 32, 0, 6 + i * 32, 0, 2.2)) },
    { name: 'Cross stitch', color: '#95702c', description: 'A second pass crosses the first row of diagonals.',
      ms: 750, steps: crosses },
    { name: 'Chain stitch', color: '#8b5373', description: 'Each open loop catches the next link in the chain.',
      ms: 1300, steps: chains },
    { name: 'Blanket stitch', color: '#537770', description: 'The needle catches the loose thread along the fabric edge.',
      ms: 1300, edge: true, steps: blanket },
    { name: 'Satin stitch', color: '#677641', description: 'Side-by-side strands fill the curve of a leaf.',
      ms: 440, steps: satin }
  ];
})();
