import {
  DoubleSide,
  FrontSide,
  MeshLambertMaterial,
  type MeshLambertMaterialParameters,
} from "three"
import { NOISE } from "./glsl"
import { animate, type Motion, motionKey } from "./motion"

/**
 * Matière peinte : la lumière tombe en aplats aux bords doux, et des coups de pinceau cassent
 * les surfaces unies. `grain` règle la force du pinceau.
 */
export function painted(
  options: MeshLambertMaterialParameters & { grain?: number; both?: boolean } & Motion = {},
) {
  const { grain = 1, both = false, clock, swim, joints, ...rest } = options
  const motion = { clock, swim, joints }
  // Une figure mobile emporte sa peinture ; sur le décor, elle est fixée au monde.
  const carried = !!(swim || joints || clock)
  const material = new MeshLambertMaterial({
    vertexColors: true,
    side: both ? DoubleSide : FrontSide,
    ...rest,
  })
  material.customProgramCacheKey = () => `peint-${grain}-${carried}-${motionKey(motion)}`
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPlace;")
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
        #include <project_vertex>
        ${
          carried
            ? "vPlace = position * 2.0;"
            : `vec4 place = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          place = instanceMatrix * place;
        #endif
        vPlace = (modelMatrix * place).xyz;`
        }`,
      )
    animate(shader, motion)
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vPlace;\n${NOISE}`)
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `
        vec3 light = outgoingLight / max(diffuseColor.rgb, vec3(0.002));
        float power = max(light.r, max(light.g, light.b)) * 3.2;
        float flatten = max(floor(power) + smoothstep(0.3, 0.7, fract(power)), 0.42) / max(power, 0.05);
        outgoingLight *= mix(1.0, flatten, 0.8);
        // Coups de pinceau obliques, à deux échelles
        vec2 s = vec2(vPlace.x + vPlace.z * 0.8, vPlace.y + vPlace.z * 0.45 - vPlace.x * 0.3);
        s = mat2(0.86, 0.5, -0.5, 0.86) * s;
        float wide = noise(s * vec2(0.55, 2.1)) + noise(s * vec2(1.7, 6.0) + 7.0) * 0.6;
        float stroke = smoothstep(0.62, 0.70, wide) - smoothstep(1.02, 1.10, wide) * 1.6;
        outgoingLight *= 1.0 + (stroke - 0.25) * ${(0.17 * grain).toFixed(3)};
        ${clock ? "// Le héros porte sa lampe : elle ne doit pas le brûler.\n outgoingLight = min(outgoingLight, diffuseColor.rgb * 1.15);" : ""}
        #include <opaque_fragment>`,
      )
  }
  return material
}
