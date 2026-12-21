import * as THREE from 'three'
import { randomStream } from './ocean.js'

// A periodic field of broad patches and narrow gaps in the wave crests.
// Rays sample this texture at the place they enter the water.
function sunlight() {
  const size = 256
  const map = new Uint8Array(size * size)
  const random = randomStream(914)
  const waves = Array.from({ length: 20 }, (_, i) => ({
    x: Math.floor(random() * (5 + i)) + 1,
    y: Math.floor(random() * 9) - 4,
    phase: random() * 6.28, weight: 1 / (i + 4)
  }))
  for (let i = 0; i < map.length; i++) {
    const x = i % size / size
    const y = Math.floor(i / size) / size
    let value = .35
    for (const w of waves) value += w.weight * Math.sin((w.x * x + w.y * y) * 6.283185 + w.phase)
    map[i] = 255 * Math.min(1, Math.max(0, value)) ** 2
  }
  const texture = new THREE.DataTexture(map, size, size, THREE.RedFormat)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

// Each ripple remains where a fish touched the surface, even as the school moves on.
export function waterSurface(clock) {
  const rings = Array.from({ length: 12 }, () => new THREE.Vector3(0, 0, -10))
  let next = 0
  function disturb(x, z) {
    rings[next].set(x, z, clock.value)
    next = (next + 1) % rings.length
  }
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { clock, rings: { value: rings } },
    vertexShader: `
      varying vec2 water;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        water = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float clock;
      uniform vec3 rings[12];
      varying vec2 water;
      void main() {
        float t = clock * .54;
        vec2 p = water;
        float slope = 0.;
        for (int i = 0; i < 12; i++) {
          float age = clock - rings[i].z;
          if (age > 3.8) continue;
          vec2 offset = water - rings[i].xy;
          float r = length(offset);
          if (r > 6.) continue;
          float chop = .06 * sin(3.7 * offset.x + t) * cos(4. * offset.y + t);
          float band = r + chop - 1.52 * age;
          float envelope = smoothstep(-1.65, -.24, band) * (1. - smoothstep(.0, .28, band));
          float fade = smoothstep(.0, .18, age) * (1. - smoothstep(.32, 3.8, age));
          float arc = .7 + .3 * sin(2.1 * offset.y + offset.x + t);
          slope += cos(10. * band) * fade * envelope * arc;
        }
        vec2 q = p + slope * vec2(.32, -.48);
        q += vec2(.35 * sin(q.y * .71 + q.x * .26 + t * .6),
                  .53 * cos(q.x * .46 - t * .58) + .19 * sin(q.x * 2.3 + t));
        float r = sin(q.y * 1.62 + t + sin(q.x - t)) + cos(q.x * .72 - t + sin(q.y * 3.2 + t));
        float glint = pow(abs(r * .5), 5.);
        vec3 color = vec3(.05,.42,.47) * (.78 + .19*r) + glint * vec3(1.35,1.62,1.52);
        color *= 1. + .64 * clamp(slope, -1., 1.);
        color += vec3(.52,.91,.84) * pow(max(0., slope), 2.);
        gl_FragColor = vec4(color, 1.);
      }`
  })
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), material)
  surface.rotation.x = Math.PI / 2
  surface.position.set(132, 0, -80)
  return { surface, disturb }
}

export function underwater(renderer, camera, clock, wave, shadow) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    depthTexture: new THREE.DepthTexture(1, 1),
    samples: Math.min(2, renderer.capabilities.maxSamples)
  })
  const size = new THREE.Vector2()
  const lamp = new THREE.Vector3()
  const direction = new THREE.Vector3()
  const view = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      image: { value: target.texture }, distances: { value: target.depthTexture },
      projectionInverse: { value: camera.projectionMatrixInverse },
      eye: { value: camera.matrixWorld }, ripples: { value: sunlight() },
      lamp: { value: lamp }, direction: { value: direction },
      lightOn: { value: 1 }, clock, wave, shadow
    },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D image, distances, ripples;
      uniform mat4 projectionInverse, eye;
      uniform vec3 lamp, direction;
      uniform vec4 wave, shadow;
      uniform float clock, lightOn;

      float grain(vec2 p) {
        return fract(52.982 * fract(dot(p, vec2(.06711, .005837))));
      }

      // Approximate the thin shaft of light around the closest point on the
      // lamp axis. Looking along the beam should leave the subject clear.
      float lampScatter(vec3 origin, vec3 ray, float limit) {
        vec3 offset = origin - lamp;
        float alignment = dot(direction, ray);
        float side = max(.001, 1. - alignment * alignment);
        float t = (alignment * dot(offset, direction) - dot(offset, ray)) / side;
        vec3 nearest = offset + ray * clamp(t, 0., limit);
        float along = dot(nearest, direction);
        float width = .14 + max(0., along) * .23;
        float radius = length(nearest - direction * along) / width;
        float visibility = smoothstep(0., .35, side) * smoothstep(0., .65, along);
        return visibility * (1. - smoothstep(.05, 1., radius)) * exp(-.14 * max(0., along));
      }

      void main() {
        vec3 origin = eye[3].xyz;
        float z = texture2D(distances, coord).r;
        vec4 view = projectionInverse * vec4(coord * 2. - 1., z * 2. - 1., 1.);
        vec3 ray = mat3(eye) * view.xyz / view.w;
        float d = length(ray);
        vec3 end = origin + ray;
        ray /= d;
        float depth = max(0., -origin.y);
        float daylight = exp(-depth * .043);
        vec3 sun = normalize(vec3(-.54, 1., -.36));
        float angle = max(0., dot(ray, sun));
        float sky = smoothstep(-.65, .64, ray.y);
        vec3 haze = mix(vec3(.001,.014,.045), vec3(.007,.177,.274), sky);
        haze += vec3(.19,.35,.32) * pow(angle, 5.);
        haze = mix(vec3(.002,.008,.031), haze, daylight);
        vec3 base = texture2D(image, coord).rgb;
        float noise = grain(gl_FragCoord.xy);

        // Sample only the brighter gaps between the waves for broken shafts of sunlight.
        float travel = min(d, 47.);
        float stepSize = travel / 12.;
        float shafts = 0.;
        for (int i = 0; i < 12; i++) {
          float t = (float(i) + .4 + .18 * noise) * stepSize;
          vec3 pos = origin + ray * t;
          vec2 entry = pos.xz - sun.xz * pos.y / sun.y;
          vec2 uv = entry / 25. + vec2(clock * .008, clock * .005);
          float light = texture2D(ripples, uv).r;
          light *= .36 + texture2D(ripples, uv * .72 - clock * .009).r;
          shafts += smoothstep(.18, .94, light) * exp(min(0.,pos.y) * .095 - t * .044);
        }
        vec3 scatter = vec3(.27, .85, 1.) * shafts * stepSize * (.010 + .038 * angle);
        scatter += vec3(1., .85, .56) * lightOn * lampScatter(origin, ray, d) * .088;
        float thickness = max(d - 12., 0.);
        vec3 trans = exp(-vec3(.059, .034, .031) * thickness * (1. + .34 * (1. - daylight)));
        vec3 col = mix(haze, base, trans) + scatter;
        // Project a moving wing onto submerged surfaces from the reconstructed
        // world position. The shadow follows the slopes and wraps across wrecks.
        if (shadow.w > 0. && end.y < origin.y - 1.) {
          vec2 dxy = end.xz - shadow.xy;
          float c=cos(shadow.z), s=sin(shadow.z);
          float wing=abs(c*dxy.x-s*dxy.y)/12.;
          float along=s*dxy.x+c*dxy.y;
          float chord=max(0.,1.-pow(wing,1.5))*(6.5+1.4*cos(wing*7.));
          float edge=3.5-5.*wing-along;
          float shade=smoothstep(-.8,.6,edge)*(1.-smoothstep(chord-.6,chord+.8,edge));
          shade *= 1.-smoothstep(.91,1.08,wing);
          col*=1.-.91*shadow.w*shade;
        }
        if (wave.w > 0. && wave.w < 75.) {
          float delta = wave.w - length(end - wave.xyz);
          col += vec3(.045,.84,.7) * exp(-abs(delta)*1.8 - d*.034);
        }
        col = max(vec3(0.), col - .001);
        col = mix(vec3(dot(col, vec3(.21,.72,.07))), col, 1.13);
        col = max(col, vec3(0.));
        col = col * (1. + col * .13) / (1. + col);
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (noise - .5) * .018;
      }`
  })
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  return (scene, search) => {
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x, size.y)
    search.getWorldPosition(lamp)
    search.target.getWorldPosition(direction).sub(lamp).normalize()
    material.uniforms.lightOn.value = search.intensity > 0 ? 1 : 0
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(screen, view)
  }
}
