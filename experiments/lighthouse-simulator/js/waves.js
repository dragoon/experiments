// Share the wave spectrum between the ocean shader and floating objects.
const swellWaves = {
  x: [.61, 1.29, 1.31, 0],
  z: [.83, -.71, 2.77, .56],
  speed: [1.38, 1.85, 2.63, .91],
  amplitude: [.57, .26, .17, .22],
  phase: [0, 0, 0, 0]
};
const stormWaves = {
  x: [.32, -.49, 1.86, -.93],
  z: [.74, .93, .42, 2.39],
  speed: [1.17, 1.51, 2.14, 2.47],
  amplitude: [.34, .23, .15, .1],
  phase: [1.7, 4.2, .6, 2.9]
};
const stormReduction = .18;

function groupHeight(group, x, z, time, reduction = 0) {
  let height = 0;
  for (let i = 0; i < 4; i++) {
    const phase = x * group.x[i] + z * group.z[i] - time * group.speed[i] + group.phase[i];
    height += (group.amplitude[i] - (i === 0 ? reduction : 0)) * Math.sin(phase);
  }
  return height;
}

export function waterHeight(x, z, time, swell, storm) {
  let wave = groupHeight(swellWaves, x, z, time, stormReduction * storm);
  if (storm > .001) wave += storm * groupHeight(stormWaves, x, z, time);
  return swell * (wave + .21 * wave * wave);
}

// Each group returns height and its x/z gradient so reflections follow the crests.
export const waves = `
  uniform float storm;
  vec3 waveGroup(vec4 phase, vec4 amplitude, vec4 kx, vec4 kz) {
    vec4 slope = amplitude * cos(phase);
    return vec3(dot(amplitude, sin(phase)), dot(slope, kx), dot(slope, kz));
  }
  vec3 waveField(vec2 p) {
    const vec4 kx = vec4(${swellWaves.x});
    const vec4 kz = vec4(${swellWaves.z});
    vec4 phase = p.x * kx + p.y * kz - time * vec4(${swellWaves.speed}) + vec4(${swellWaves.phase});
    vec4 amplitude = vec4(${swellWaves.amplitude});
    amplitude.x -= ${stormReduction} * storm;
    vec3 field = waveGroup(phase, amplitude, kx, kz);
    if (storm > .001) {
      // Crossing swells and short chop break up the long fronts between sets.
      const vec4 sx = vec4(${stormWaves.x});
      const vec4 sz = vec4(${stormWaves.z});
      vec4 crossPhase = p.x * sx + p.y * sz - time * vec4(${stormWaves.speed})
                      + vec4(${stormWaves.phase});
      field += storm * waveGroup(crossPhase, vec4(${stormWaves.amplitude}), sx, sz);
    }
    return field;
  }
`;
