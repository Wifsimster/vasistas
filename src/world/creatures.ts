import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  ShaderMaterial,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { CYAN, PINK } from "./palette"

type Section = { x: number; y: number; w: number; h: number }

/** Corps lisse à partir de sections ovales, de la tête (x < 0) vers la queue. */
export function hull(section: (t: number) => Section, rings = 48, sides = 20) {
  const position: number[] = []
  const index: number[] = []
  for (let i = 0; i <= rings; i++) {
    const s = section(i / rings)
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2
      position.push(s.x, s.y + Math.sin(a) * s.h, Math.cos(a) * s.w)
    }
  }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j
      index.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1)
    }
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** Nageoire : une courbe qui s'effile, décrite par ses deux bords. */
export function fin(
  edge: (t: number) => [number, number, number, number, number, number],
  steps = 10,
) {
  const position: number[] = []
  const index: number[] = []
  for (let i = 0; i <= steps; i++) position.push(...edge(i / steps))
  for (let i = 0; i < steps; i++) {
    const a = i * 2
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

function whaleGeometry() {
  const body = hull((t) => {
    const x = -11 + t * 23
    const bulk =
      t < 0.3
        ? Math.sin((t / 0.3) * Math.PI * 0.5) ** 0.55
        : Math.cos(((t - 0.3) / 0.7) * Math.PI * 0.5) ** 1.15
    return {
      x,
      y: 0.5 * Math.sin(t * 2.6) + t * t * 0.9,
      w: 0.12 + bulk * 2.6,
      h: 0.1 + bulk * 2.3,
    }
  })
  const parts = [body]
  for (const s of [-1, 1]) {
    // Longues pectorales, puis nageoire caudale
    parts.push(
      fin((t) => {
        const w = 1.9 * (1 - t) ** 0.6 + 0.05
        const x = -5 + t * 4.2
        const y = -1.1 - t * 2.2 + t * t * 0.7
        return [x, y, s * (2 + t * 5), x + w, y, s * (2 + t * 5)]
      }),
      fin((t) => {
        const w = 2 * (1 - t) ** 0.7 + 0.05
        const x = 11.2 + t ** 1.4 * 2.6
        return [x, 1.35 + t * 0.5, s * t * 4.3, x + w, 1.35 + t * 0.5, s * t * 4.3]
      }),
    )
  }
  parts.push(fin((t) => [4.6 + t * 1.5, 1.5 + t * 1.1, 0, 6.6 - t * 0.1, 1.2 + t * 1.3, 0], 5))
  return mergeGeometries(parts)
}

function koiGeometry() {
  const body = hull(
    (t) => {
      const bulk =
        t < 0.32
          ? Math.sin((t / 0.32) * Math.PI * 0.5) ** 0.6
          : Math.cos(((t - 0.32) / 0.68) * Math.PI * 0.5) ** 0.8
      return { x: -3 + t * 5.4, y: 0, w: 0.05 + bulk * 0.75, h: 0.06 + bulk * 1.1 }
    },
    28,
    14,
  )
  const parts = [
    body,
    fin((t) => [
      -1.4 + t * 2.4,
      0.95 - t * 0.3,
      0,
      -0.9 + t * 3.2,
      0.95 + Math.sin(t * Math.PI) * 1.1,
      0,
    ]),
  ]
  for (const s of [-1, 1])
    parts.push(
      fin((t) => [
        -1.2 + t * 1.6,
        -0.5 - t * 0.6,
        s * (0.6 + t * 1.7),
        -0.4 + t * 2,
        -0.5 - t * 0.9,
        s * (0.6 + t * 1.2),
      ]),
      fin((t) => [2.3 + t * 3, s * t * 1.5, s * t * 0.3, 2.3 + t * 2, s * t * 0.3, 0]),
    )
  return mergeGeometries(parts)
}

/** Lumière projetée : bords brillants, lignes de balayage, ondulation de la nage. */
export function hologram(main: string, accent: string, amplitude: number, length: number) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      tint: { value: new Color(main) },
      accent: { value: new Color(accent) },
      amplitude: { value: amplitude },
      span: { value: length },
    },
    vertexShader: /* glsl */ `
      uniform float time, amplitude, span;
      varying vec3 at, n, view;
      void main() {
        vec3 p = position;
        float t = p.x / span + 0.5;
        p.y += sin(time * 1.3 - t * 4.0) * amplitude * t * t;
        p.y += sin(time * 1.6 + abs(p.z) * 0.35) * amplitude * 0.12 * abs(p.z);
        at = position;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        n = normalMatrix * normal;
        view = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float time, span;
      uniform vec3 tint, accent;
      varying vec3 at, n, view;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(n), normalize(view))), 1.6);
        float scan = 0.72 + 0.28 * step(0.45, fract(at.y * 3.2 + time * 0.25));
        float lines = smoothstep(0.86, 0.95, fract(at.x * 1.1)) * 0.35;
        // Plis du ventre
        float belly = smoothstep(0.0, -0.8, at.y) * smoothstep(0.55, 0.8, fract(at.z * 1.9)) * 0.35;
        vec3 c = mix(tint, accent, smoothstep(-0.1, 0.5, at.x / span) * 0.55 + rim * 0.25);
        gl_FragColor = vec4(c * (0.16 + rim * 0.95 + lines + belly) * scan, 1.0);
      }`,
  })
}

/** La baleine et les carpes qui nagent entre les immeubles. */
export class Creatures {
  readonly object = new Group()
  private whale = new Mesh(whaleGeometry(), hologram("#3f8dff", CYAN, 1.5, 26))
  private koi = [
    {
      mesh: new Mesh(koiGeometry(), hologram(CYAN, PINK, 0.7, 8)),
      r: 15,
      y: 12,
      speed: 0.13,
      phase: 0.6,
    },
    {
      mesh: new Mesh(koiGeometry(), hologram(PINK, "#ffd0a0", 0.7, 8)),
      r: 13.5,
      y: 7.5,
      speed: -0.17,
      phase: 2.6,
    },
    {
      mesh: new Mesh(koiGeometry(), hologram("#7dffd0", CYAN, 0.7, 8)),
      r: 50,
      y: 24,
      speed: 0.06,
      phase: 4,
    },
  ]

  constructor() {
    this.object.add(this.whale, ...this.koi.map((k) => k.mesh))
    for (const mesh of this.object.children) mesh.frustumCulled = false
  }

  /** `party` va de 0 à 1 : à la fin, la baleine descend danser autour du sapin. */
  update(time: number, party: number) {
    const a = time * (0.045 + party * 0.05) + 0.4
    const r = 24 - party * 5
    this.whale.position.set(
      Math.sin(a) * r * 1.25,
      32 - party * 9 + Math.sin(time * 0.4) * 1.2,
      -14 * (1 - party) + Math.cos(a) * r * 0.8,
    )
    this.whale.rotation.set(0, a + Math.PI, Math.sin(time * 0.4 + 1) * 0.06)
    this.whale.material.uniforms.time.value = time
    for (const k of this.koi) {
      const b = time * k.speed + k.phase
      k.mesh.position.set(
        Math.sin(b) * k.r,
        k.y + Math.sin(time * 0.6 + k.phase) * 1.4,
        Math.cos(b) * k.r,
      )
      k.mesh.rotation.y = b + (k.speed > 0 ? Math.PI : 0)
      k.mesh.material.uniforms.time.value = time * 1.7 + k.phase
    }
  }
}
