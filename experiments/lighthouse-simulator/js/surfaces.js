import * as THREE from "three";

// Keep the original flat normals and let Three handle direct lights and shadows.
export function weatheredMaterial({ noiseVolume, rain, snow, swell, horizon, zenith }) {
  const material = new THREE.MeshStandardMaterial({ flatShading: true, vertexColors: true });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { noiseVolume, rain, snow, swell, horizon, zenith });
    shader.vertexShader = `
      attribute float dryRoughness, skyVisibility;
      varying float finish, visibility;
      varying vec3 surfacePosition;
    ` + shader.vertexShader.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      finish = dryRoughness;
      visibility = skyVisibility;
      surfacePosition = (modelMatrix * vec4(position, 1.)).xyz;
    `);
    shader.fragmentShader = `
      uniform highp sampler3D noiseVolume;
      uniform float rain, snow, swell;
      uniform vec3 horizon, zenith;
      varying float finish, visibility;
      varying vec3 surfacePosition;
    ` + shader.fragmentShader.replace("#include <normal_fragment_begin>", `
      #include <normal_fragment_begin>
      vec3 face = inverseTransformDirection(normal, viewMatrix);
      float powder = snow * smoothstep(.32, .78, face.y);
      // Broad patches on stone, stretched vertically into runoff on walls.
      vec3 p = surfacePosition * vec3(1.8, .95, 1.8) / 32.;
      float grain = .72 * texture(noiseVolume, p).r + .28 * texture(noiseVolume, p * 3.7).r;
      float exposure = smoothstep(-.36, .8, face.y);
      float spray = 1. - smoothstep(.05, .48 + swell + .38 * grain, surfacePosition.y);
      float film = max(spray, rain * (.52 + .6 * exposure));
      float wet = saturate(film * (.54 + .78 * smoothstep(.23, .74, grain))) * (1. - powder);
      // Turf and foliage absorb rain without developing a glossy coating.
      float gloss = wet * (1. - smoothstep(.94, 1., finish));
      float dry = clamp(finish + .27 * (grain - .5), .4, 1.);
      roughnessFactor = mix(mix(dry, .18 + .14 * grain, gloss), .96, powder);
      diffuseColor.rgb *= 1. - .36 * wet;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82,.89,1.), powder);
    `).replace("#include <lights_fragment_end>", `
      #include <lights_fragment_end>
      // Only ambient diffuse light is occluded. Keep the lamps and wet glints intact.
      reflectedLight.indirectDiffuse *= mix(.45, 1., visibility * visibility);
      // The procedural sky is in display space. Approximate its linear reflection
      // on each wet facet without a second scene render or a normal map.
      vec3 eye = normalize(cameraPosition - surfacePosition);
      float skyHeight = reflect(-eye, face).y;
      vec3 sky = mix(horizon, zenith, smoothstep(.0, .95, skyHeight));
      float grazing = pow(1. - saturate(dot(face, eye)), 4.);
      reflectedLight.indirectSpecular += sky * sky * gloss * smoothstep(-.12, .3, skyHeight)
          * (.065 + .32 * grazing);
    `);
  };
  return material;
}
