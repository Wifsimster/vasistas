import { BufferGeometry, Color, Float32BufferAttribute, Points, ShaderMaterial } from "three"
import { seeded } from "./random"
import type { Moment } from "./world"

type Options = {
  count: number
  color: string
  /** Vitesse verticale moyenne, négative pour tomber. */
  rise: number
  sway: number
  size: number
  shape: "flake" | "bubble" | "petal"
}

const SHAPES = {
  flake: "alpha = smoothstep(0.5, 0.3, d);",
  bubble:
    "alpha = smoothstep(0.5, 0.44, d) * (0.18 + smoothstep(0.3, 0.46, d) * 0.8) + smoothstep(0.12, 0.06, length(q - vec2(-0.16, 0.18)));",
  petal:
    "vec2 r = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * q; alpha = smoothstep(0.5, 0.44, length(r * vec2(1.0, 1.9 + sin(spin * 1.7) * 0.8)));",
}

/** Neige, bulles ou pétales sans fin : le même nuage, replié autour de la fenêtre. */
export class Particles {
  readonly object: Points<BufferGeometry, ShaderMaterial>

  constructor(o: Options) {
    const random = seeded(1)
    const geometry = new BufferGeometry()
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(
        Array.from({ length: o.count * 3 }, () => random.next()),
        3,
      ),
    )
    this.object = new Points(
      geometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          time: { value: 0 },
          center: { value: null },
          pixels: { value: 1 },
          tint: { value: new Color(o.color) },
          rise: { value: o.rise },
          sway: { value: o.sway },
          size: { value: o.size },
        },
        vertexShader: /* glsl */ `
          uniform float time, pixels, rise, sway, size;
          uniform vec3 center;
          varying float fade, spin;
          const vec3 box = vec3(70.0, 44.0, 70.0);
          void main() {
            vec3 p = position * box;
            p.y += time * rise * (0.7 + fract(position.x * 91.0) * 0.6);
            p.x += sin(time * 0.6 + position.z * 40.0) * sway;
            p.z += cos(time * 0.5 + position.y * 40.0) * sway * 0.6;
            p = mod(p - center + box * 0.5, box) - box * 0.5 + center;
            vec4 mv = viewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            float s = size * (0.5 + fract(position.y * 57.0));
            gl_PointSize = max(s * pixels / -mv.z, 1.0);
            spin = time * (1.0 + fract(position.x * 13.0) * 2.0) + position.y * 60.0;
            vec3 edge = abs(p - center) / box;
            fade = smoothstep(0.5, 0.4, max(edge.x, max(edge.y, edge.z)));
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 tint;
          varying float fade, spin;
          void main() {
            vec2 q = gl_PointCoord - 0.5;
            float d = length(q);
            float alpha;
            ${SHAPES[o.shape]}
            gl_FragColor = vec4(tint, alpha * fade * 0.9);
          }`,
      }),
    )
    this.object.frustumCulled = false
  }

  update({ time, glass, pixels }: Moment) {
    const { uniforms } = this.object.material
    uniforms.time.value = time
    uniforms.center.value = glass
    uniforms.pixels.value = pixels
  }
}
