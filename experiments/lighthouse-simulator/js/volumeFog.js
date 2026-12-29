import * as THREE from "three";

// Pack 32 view-depth slices into two 2D textures. The first stores the local
// medium, the second the integral from the eye to each slice boundary.
const layout = `
  const vec2 tiles = vec2(8., 4.);
  const float sliceLength = 1.75;
  uniform vec2 sliceSize;
`;

// Advect both the broad banks and the smaller curls through world space.
// The shaft shader uses the same field, including its height and wind shear.
export const mistField = `
  uniform highp sampler3D noiseVolume;
  uniform float wind, fog, storm;
  float mistField(vec3 p) {
    vec3 q = p - vec3(.93, 0., .21) * wind;
    q.x += .58 * sin(q.z * .48 + wind * .32 + p.y * .75);
    vec3 uv = q * vec3(.22, .53, .22) / 32.;
    float bank = texture(noiseVolume, uv).r;
    float curl = texture(noiseVolume, uv * 2.38 + vec3(.002, .003, 0.) * wind).r;
    float n = mix(bank, curl, .26 + .1 * storm);
    float ridge = texture(noiseVolume, uv * vec3(.6, 1.65, .83) + vec3(.23, .07, .31)).r;
    n += .32 * (ridge - .5);
    float top = 1.6 + 2.65 * fog + (bank - .5) * 5.5 + (ridge - .5) * 2.4;
    float layer = 1. - smoothstep(.15, max(.6, top + 1.2), p.y);
    float ribbon = smoothstep(.42, .67, n);
    float veil = 1. - smoothstep(4., 16., p.y);
    return (.06 + 2.3 * ribbon) * layer + (.068 + .32 * ribbon) * veil;
  }
`;

const medium = layout + mistField + `
  uniform mat4 inverseProjection;
  uniform vec3 lamps[LAMP_COUNT], haze, horizon, flashPosition;
  uniform float flash;
  void main() {
    vec2 tile = floor(gl_FragCoord.xy / sliceSize);
    vec2 uv = fract(gl_FragCoord.xy / sliceSize);
    vec3 viewRay = (inverseProjection * vec4(uv * 2. - 1., 1., 1.)).xyz;
    vec3 ray = viewRay * mat3(viewMatrix);
    float z = tile.x + tile.y * tiles.x;
    vec3 stepRay = ray * sliceLength;
    vec3 p = cameraPosition + (z + .5) * stepRay;
    float density = 0.;
    vec3 light = vec3(0.);
    if (p.y < 18. && p.y > -2.) {
      density = .5 * (mistField(p - .25 * stepRay) + mistField(p + .25 * stepRay));
      density *= fog * fog * (.103 + .042 * storm) * length(stepRay);
      // Cool skylight along the bank tops, warmer pools around the landing.
      light = mix(haze, horizon, (.3 + storm * .22) * smoothstep(.2, 4., p.y));
      light *= 1.06 + .18 * storm - .17 * smoothstep(.01, .16, density / length(stepRay));
      float glow = 0.;
      for (int i = 0; i < LAMP_COUNT; i++) {
        vec3 delta = lamps[i] - p;
        vec3 a = delta + .25 * stepRay;
        vec3 b = delta - .25 * stepRay;
        vec2 d2 = vec2(dot(a, a), dot(b, b));
        vec2 falloff = (1. - smoothstep(0., 14., d2)) / (1. + 1.45 * d2);
        glow += .5 * (falloff.x + falloff.y);
      }
      light += vec3(1., .42, .12) * glow * 1.42;
      float scatter = exp(-4. * length(normalize(ray) - flashPosition));
      light += flash * vec3(.62, .74, 1.) * (.32 + .55 * scatter);
    }
    // Store source radiance scaled for normalized 8-bit render targets.
    gl_FragColor = vec4(light / 3., 1. - exp(-density));
  }
`;

const integrate = layout + `
  uniform sampler2D medium;
  void main() {
    vec2 tile = floor(gl_FragCoord.xy / sliceSize);
    ivec2 pixel = ivec2(mod(gl_FragCoord.xy, sliceSize));
    int last = int(tile.x + tiles.x * tile.y);
    vec3 scattering = vec3(0.);
    float transmittance = 1.;
    for (int i = 0; i <= last; i++) {
      ivec2 offset = ivec2(i % 8, i / 8) * ivec2(sliceSize);
      vec4 cell = texelFetch(medium, pixel + offset, 0);
      scattering += transmittance * cell.a * cell.rgb * 3.;
      transmittance *= 1. - cell.a;
    }
    gl_FragColor = vec4(scattering, transmittance);
  }
`;

// Resolve at the actual fragment depth. Adjacent polygons never sample
// one another's depths, even along the thin railings and the moving surf.
export const fogLookup = layout + `
  uniform sampler2D fogAtlas;
  uniform vec2 inverseViewport;
  uniform float volumeAmount;
  vec4 readFog(float z, vec2 uv) {
    if (z < 0.) return vec4(0., 0., 0., 1.);
    vec2 tile = vec2(mod(z, tiles.x), floor(z / tiles.x));
    vec2 edge = .5 / sliceSize;
    return texture(fogAtlas, (tile + clamp(uv, edge, 1. - edge)) / tiles);
  }
  vec4 fogAt(float depth) {
    if (volumeAmount == 0.) return vec4(0., 0., 0., 1.);
    vec2 uv = gl_FragCoord.xy * inverseViewport;
    float z = min(depth / sliceLength, tiles.x * tiles.y);
    float i = floor(z);
    vec4 air = mix(readFog(i - 1., uv), readFog(min(i, 31.), uv), fract(z));
    return mix(vec4(0., 0., 0., 1.), air, volumeAmount);
  }
  vec3 throughFog(vec3 color) {
    vec4 air = fogAt(1. / gl_FragCoord.w);
    return color * air.a + air.rgb;
  }
`;

export function createVolumeFog(renderer, scene, u) {
  const size = new THREE.Vector2(), viewport = new THREE.Vector2();
  const type = renderer.extensions.has("EXT_color_buffer_float") ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const cells = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type });
  const atlas = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type });
  const lookup = {
    fogAtlas: { value: atlas.texture }, sliceSize: { value: size },
    inverseViewport: { value: new THREE.Vector2() }, volumeAmount: u.volumeAmount
  };
  Object.assign(u, lookup);
  const lamps = scene.children.filter(child => child.isPointLight).map(light => light.position);
  const inverseProjection = { value: new THREE.Matrix4() };
  const vertexShader = "void main() { gl_Position = vec4(position.xy, 0., 1.); }";
  function pass(fragmentShader, uniforms) {
    return new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false });
  }
  const sample = pass(medium, { ...u, inverseProjection, lamps: { value: lamps } });
  sample.defines.LAMP_COUNT = lamps.length;
  const march = pass(integrate, { sliceSize: lookup.sliceSize, medium: { value: cells.texture } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sample);
  quad.frustumCulled = false;

  // Preserve the surface shader's AO and wetness hooks. Three applies fog
  // after its display transform, matching the sky and water shaders.
  const installed = new WeakSet();
  function attach(root) {
    root.traverse(({ material }) => {
      if (!material || material.isShaderMaterial || installed.has(material)) return;
      installed.add(material);
      const compile = material.onBeforeCompile;
      const effect = material.transparent
        ? "gl_FragColor.a *= fogAt(1. / gl_FragCoord.w).a;"
        : "gl_FragColor.rgb = throughFog(gl_FragColor.rgb);";
      const key = material.customProgramCacheKey() + effect;
      material.customProgramCacheKey = () => key + "-volume";
      material.onBeforeCompile = (shader, renderer) => {
        compile.call(material, shader, renderer);
        Object.assign(shader.uniforms, lookup);
        shader.fragmentShader = fogLookup + shader.fragmentShader.replace("#include <fog_fragment>", `
          #include <fog_fragment>
          ${effect}
        `);
      };
    });
  }
  function render(camera) {
    if (!u.volumeAmount.value) return;
    renderer.getDrawingBufferSize(viewport);
    lookup.inverseViewport.value.set(1 / viewport.x, 1 / viewport.y);
    const scale = Math.min(1 / 7, 192 / Math.max(viewport.x, viewport.y));
    size.copy(viewport).multiplyScalar(scale).ceil();
    for (const target of [cells, atlas]) target.setSize(size.x * 8, size.y * 4);
    inverseProjection.value.copy(camera.projectionMatrixInverse);
    quad.material = sample;
    renderer.setRenderTarget(cells);
    renderer.render(quad, camera);
    quad.material = march;
    renderer.setRenderTarget(atlas);
    renderer.render(quad, camera);
    renderer.setRenderTarget(null);
  }
  return { attach, render };
}
