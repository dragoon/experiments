import * as THREE from "three";
import { fogLookup } from "./volumeFog.js?v=30";

// Sky and water share the same light direction, cloud palette and wind clock.
// These shaders work directly in display space to preserve the painted colors.
const common = fogLookup + `
  uniform vec3 zenith, horizon, haze, clouds, lightColor, sea, flashPosition;
  uniform float time, wind, fog, swell, night, cover, sunlight, flash, rain;
  const vec3 sun = vec3(-.588, .074, -.8055);
  float hash(vec2 p) {
    vec3 p3 = fract(p.xyx * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3. - 2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
               mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    return noise(p)*.54 + noise(p*2.13)*.26 + noise(p*4.63)*.13 + noise(p*9.1)*.07;
  }
  float boltLight(vec3 dir) {
    return flash * (.16 + .72 * exp(-5. * length(dir - flashPosition)));
  }
`;

export function createSky(uniforms) {
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.);
      }`,
    fragmentShader: common + `
      varying vec3 direction;
      void main() {
        vec3 dir = normalize(direction);
        float h = max(0., dir.y);
        float d = length(dir - sun);
        vec3 color = mix(horizon, zenith, 1. - exp(-h * 5.9));
        float warmth = exp(-d * 3.4) * sunlight;
        color += lightColor * warmth * .64;
        color += lightColor * sunlight * .27 * exp(-d*13.);
        float disc = 1. - smoothstep(.034, .035, d);
        vec3 diskColor = mix(vec3(1.,.98,.79), vec3(.87,.97,1.), night);
        color = mix(color, diskColor, disc * sunlight);
        vec2 stars = vec2(atan(dir.x, dir.z),asin(dir.y)) * 315.;
        float star = hash(floor(stars));
        color += night * smoothstep(.055,.26,h) * step(.987,star)
            * (1. - smoothstep(.0,.31,length(fract(stars)-.5))) * (.6+.3*sin(time*1.4+star*500.));

        // Two perspective cloud decks with stepped edges and sunlit undersides.
        // Thin out the clouds toward the horizon while keeping their cores opaque.
        float lowSky = 1. - smoothstep(.003, .145, h);
        for (int i=0; i<2; i++) {
          float layer = float(i);
          vec2 p = dir.xz / (h + .09 + layer*.08);
          p *= vec2(1.12, 2.48) + layer*.55;
          p.y += .105*sin(p.x*1.5 + layer*3.) + .048*sin(p.x*4.);
          p.x -= wind*(.05 + layer*.037);
          p += vec2(31.7, 56.26) * (1.+layer);
          float n = fbm(p) + .048*noise(p*vec2(9.,28.));
          float base = .655 - cover*.29 + layer*.095 + lowSky*.14;
          float mask = smoothstep(base-.016, base+.012, n) * smoothstep(.003, .04, h);
          float edge = smoothstep(base-.025, base+.16, n);
          vec3 tint = mix(horizon, clouds, .52 + edge*.43);
          tint += lightColor * warmth * (.16 + .27 * (1.-edge));
          tint *= .92 + floor(n*9.) * .017;
          color = mix(color, tint, mask);
        }
        color += vec3(.69,.8,1.) * boltLight(dir);
        color = mix(color, haze, smoothstep(.42,1.,fog) * (.74 - .44 * volumeAmount) * exp(-h*3.));
        gl_FragColor = vec4(throughFog(color), 1.);
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 18), material);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  return sky;
}

// Each group returns height and its x/z gradient so reflections follow the crests.
const waves = `
  uniform float storm;
  vec3 waveGroup(vec4 phase, vec4 amplitude, vec4 kx, vec4 kz) {
    vec4 slope = amplitude * cos(phase);
    return vec3(dot(amplitude, sin(phase)), dot(slope, kx), dot(slope, kz));
  }
  vec3 waveField(vec2 p) {
    const vec4 kx = vec4(.61, 1.29, 1.31, 0.);
    const vec4 kz = vec4(.83, -.71, 2.77, .56);
    vec4 phase = p.x * kx + p.y * kz - time * vec4(1.38, 1.85, 2.63, .91);
    vec3 field = waveGroup(phase, vec4(.57 - .18*storm, .26, .17, .22), kx, kz);
    if (storm > .001) {
      // A nearby frequency builds sets of larger waves. Crossing swells and
      // shorter chop break up the long, evenly spaced fronts between sets.
      const vec4 sx = vec4(.32, -.49, 1.86, -.93);
      const vec4 sz = vec4(.74, .93, .42, 2.39);
      vec4 crossPhase = p.x * sx + p.y * sz - time * vec4(1.17, 1.51, 2.14, 2.47)
                      + vec4(1.7, 4.2, .6, 2.9);
      field += storm * waveGroup(crossPhase, vec4(.34, .23, .15, .1), sx, sz);
    }
    return field;
  }
`;

export function createOcean(uniforms, shore) {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, shore: { value: shore } },
    vertexShader: `
      varying vec3 world;
      uniform float swell, time;
      ${waves}
      void main() {
        vec2 p = position.xy;
        float wave = waveField(p).x;
        float height = swell * (wave + .21*wave*wave);
        world = vec3(p.x, height, p.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: common + waves + `
      uniform sampler2D shore;
      uniform vec3 beacon;
      uniform float angle, beamCount;
      varying vec3 world;
      void main() {
        vec2 p = world.xz;
        vec3 eye = cameraPosition-world;
        float dist = length(eye);
        vec3 V = eye/dist;
        vec3 field = waveField(p);
        float wave = field.x;
        vec2 slope = swell * (1. + .42 * wave) * field.yz;
        vec3 N = normalize(vec3(-slope.x, 1., -slope.y));
        float ripples = noise(p * vec2(2.7,6.1) - time*.7);
        float chop = noise(p * vec2(.92,2.12) - time*.43);
        vec3 reflected = reflect(-V, N);
        float fresnel = pow(1.-clamp(dot(N,V),0.,1.), 3.);
        float swellTint = .8 + .21 * wave + .13 * chop + .42 * N.z - .31 * N.x;
        vec3 color = sea * swellTint;
        float distant = smoothstep(22.,88.,dist);
        vec3 reflectedSky = mix(horizon,zenith,.48 + .32 * clamp(reflected.y,0.,1.));
        color = mix(color, reflectedSky, (.09 + .47*fresnel + distant*.22) * (.83 + ripples*.17));
        color += vec3(.04,.1,.1)*max(0.,wave)*swell;
        // Island occlusion and broken, camera-dependent reflection paths.
        vec2 sight = normalize(-V.xz);
        vec2 inland = normalize(-p + .0001);
        float island = smoothstep(.72,.99,dot(sight,inland)) * (1.-smoothstep(5.,18.,length(p)));
        color *= 1. - island*.46;
        float sparkle = .43*ripples+.24*chop+.33*fresnel;
        float offset = (chop-.5)*.22 + (ripples-.5)*.11 + N.x*.28;
        float path = abs(dot(sight, vec2(-sun.z,sun.x)) + offset);
        float gold = (1. - smoothstep(.0,.105,path)) * smoothstep(.34,.7,sparkle);
        gold += exp(-path*8.) * .19;
        gold *= sunlight * max(0.,dot(sight,sun.xz)) * (1.-island);
        color += lightColor * gold * 1.34;
        vec2 beamDir = vec2(cos(angle),-sin(angle));
        float facing = dot(-inland,beamDir);
        float beam = pow(beamCount>1.5 ? abs(facing) : max(0.,facing), 48.);
        float column = abs(dot(sight,vec2(-inland.y,inland.x))+offset);
        float lantern = exp(-column*18.) * island * (.84 + beam);
        // Light from the timber landing breaks up across the wavelets.
        vec2 pier = p - vec2(-8., 5.79);
        float lamp = abs(dot(pier,vec2(-sight.y,sight.x)) + offset * 3.);
        color += vec3(1.,.46,.13) * exp(-lamp*3. - length(pier)*.37)
            * smoothstep(.24,.56,sparkle);
        color += beacon * (lantern + beam*.24) * smoothstep(.31,.67,sparkle) * (1.-distant);

        float mask = texture2D(shore, p / 32. + .5).a;
        float foamNoise = .58*ripples + .42*chop;
        float lace = sin(mask*24. + time*2.4 + chop*5.)*.09;
        float surf = smoothstep(.66,.72,mask*.54 + foamNoise*.64 + lace + wave*.13);
        float crest = smoothstep(.89,1.07,wave + .28*ripples) * smoothstep(.18,.55,swell);
        float foam = max(surf,crest);
        color += vec3(.08,.21,.21)*mask*(.5 + foamNoise);
        color = mix(color, vec3(.78,.9,.88), foam*(.46+.4*ripples));
        color += smoothstep(.71,.75,sparkle) * .28;
        color += rain * .22 * step(.94,noise(p*12.+time*8.));
        color += vec3(.45,.6,.95) * boltLight(reflected) * (.5+fresnel);
        float mist = smoothstep(22.-fog*12., 125.-fog*88., dist);
        mist = mix(mist, smoothstep(34., 105., dist), volumeAmount);
        color = mix(color, haze, mist*(.57 + .4*fog));
        color += lightColor * gold * .5 * mist;
        color = mix(color, haze, smoothstep(112.,195.,dist) * .58);
        color += vec3(.32,.38,.52) * flash * mist;
        gl_FragColor = vec4(throughFog(color),1.);
      }`
  });
  // Concentrate vertices near the island where the wave silhouettes are visible.
  const geo = new THREE.PlaneGeometry(2, 2, 244, 244);
  const pos = geo.attributes.position;
  const expand = n => n * (39 + 180 * Math.pow(n, 6));
  for (let i = 0; i < pos.count; i++) {
    pos.setXY(i, expand(pos.getX(i)), expand(pos.getY(i)));
  }
  material.side = THREE.DoubleSide;
  const ocean = new THREE.Mesh(geo, material);
  ocean.frustumCulled = false;
  return ocean;
}
