// The glass of Rigged (github.com/kaonis/rigged, web/src/stage/looks.ts), without the light that runs through a finished name.
import * as THREE from 'three'

/**
 * Glass without real see-through, which phones can't draw fast enough. Each point follows one bent ray to the far
 * side of its cube, and the light there depends on how close to an edge it comes out. Every block
 * has one colour of its own.
 */
export function glass(): THREE.Material {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.12, specularIntensity: 1 })
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vOut; varying vec3 vEye;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vAt = position; vOut = normal;
        vec3 inWorld = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
        vEye = transpose(mat3(instanceMatrix)) * (cameraPosition - inWorld);`,
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vOut; varying vec3 vEye;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.3;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 ray = refract(-normalize(vEye), normalize(vOut), 1.0 / 1.45);
        ray += vec3(equal(ray, vec3(0.0))) * 1e-4;
        vec3 far = (0.5 * sign(ray) - vAt) / ray;
        vec3 end = abs(vAt + ray * max(0.0, min(far.x, min(far.y, far.z))));
        float edge = end.x + end.y + end.z - max(end.x, max(end.y, end.z)) - min(end.x, min(end.y, end.z));
        vec3 near = abs(vAt);
        float rim = near.x + near.y + near.z - max(near.x, max(near.y, near.z)) - min(near.x, min(near.y, near.z));
        float lit = 0.52 + 0.3 * smoothstep(0.3, 0.36, edge) + 0.5 * smoothstep(0.38, 0.45, rim);
        totalEmissiveRadiance += vColor.rgb * mix(vColor.rgb, vec3(1.0), 0.5 + 0.35 * edge) * lit;`,
      )
  }
  return m
}
