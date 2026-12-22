import * as THREE from 'three';
import { MAP_SIZE } from '../data/mapLayout';

/** Dünya malzemelerinin ortak değerleri (tek yerden güncellenir). */
export const world = {
  time: { value: 0 },
  fogMap: { value: null as THREE.Texture | null },
};

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

/** Savaş sisini yüzeyin kendisine işler; ağaçlar ve kuleler de kararır. */
export function addWarFog(sh: Shader, wind = 0): void {
  sh.uniforms.wfMap = world.fogMap;
  sh.uniforms.uTime = world.time;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWf;\nuniform float uTime;');
  if (wind > 0)
    sh.vertexShader = sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
      {
        vec2 ip = instanceMatrix[3].xz;
        float k = transformed.y * transformed.y * ${wind.toFixed(4)};
        float w = sin(uTime * 1.3 + ip.x * 0.12 + ip.y * 0.09) + 0.5 * sin(uTime * 3.1 + ip.x * 0.7 + transformed.x * 1.5);
        transformed.x += w * k; transformed.z += w * k * 0.5;
      }
      #endif`,
    );
  sh.vertexShader = sh.vertexShader.replace(
    '#include <project_vertex>',
    `#include <project_vertex>
    {
      vec4 wp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
      wp = instanceMatrix * wp;
      #endif
      vWf = (modelMatrix * wp).xyz;
    }`,
  );
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWf;\nuniform sampler2D wfMap;\nuniform float uTime;')
    .replace(
      '#include <opaque_fragment>',
      `{
        float seen = texture2D(wfMap, vec2(vWf.x, ${MAP_SIZE.toFixed(1)} - vWf.z) / ${MAP_SIZE.toFixed(1)}).r;
        vec3 grey = vec3(dot(outgoingLight, vec3(0.3, 0.55, 0.15)));
        outgoingLight = mix(mix(outgoingLight, grey, 0.35) * vec3(0.3, 0.36, 0.5), outgoingLight, seen);
      }
      #include <opaque_fragment>`,
    );
}
