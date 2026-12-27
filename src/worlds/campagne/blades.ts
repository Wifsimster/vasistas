import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  Object3D,
  ShaderMaterial,
  Vector3,
} from "three"
import { seeded } from "../../world/random"
import { FOG, MILL_SPOT } from "./tones"

export type Tuft = { x: number; y: number; z: number; size: number; turn: number }

/** Partagé par tous les brins : vent, passage de la lanterne, lumière rendue par le moulin. */
export const breeze = {
  time: { value: 0 },
  player: { value: new Vector3(0, 99, 0) },
  /** Rayon, autour du moulin, où les champs ont retrouvé leur éclat. */
  lit: { value: 0 },
}

/** Touffe : des tiges fines, avec ou sans épi. Hauteur 1. */
function tuft(stalks: number, spread: number, ear: number, width: number) {
  const random = seeded(4)
  const position: number[] = []
  const grain: number[] = []
  const tri = (points: number[][], isGrain: number) => {
    for (const p of points) position.push(...p)
    grain.push(isGrain, isGrain, isGrain)
  }
  for (let i = 0; i < stalks; i++) {
    const a = (i / stalks) * 6.28 + random.range(-0.4, 0.4)
    const d = spread * Math.sqrt(random.next())
    const x = Math.cos(a) * d
    const z = Math.sin(a) * d
    const h = random.range(0.78, 1)
    const face = random.range(0, 3.14)
    const cx = Math.cos(face)
    const cz = Math.sin(face)
    const lean = [x * 0.5 + random.range(-0.1, 0.1), z * 0.5 + random.range(-0.1, 0.1)]
    const top = [x + lean[0], h, z + lean[1]]
    tri([[x - cx * width, 0, z - cz * width], [x + cx * width, 0, z + cz * width], top], 0)
    if (!ear) continue
    // Épi : deux losanges croisés, puis ses barbes
    for (const [ux, uz] of [
      [cx, cz],
      [-cz, cx],
    ]) {
      const w = ear * 0.21
      const low = [top[0], h - ear * 0.55, top[2]]
      const high = [top[0] + lean[0] * 0.3, h + ear * 0.6, top[2] + lean[1] * 0.3]
      const left = [top[0] - ux * w, h, top[2] - uz * w]
      const right = [top[0] + ux * w, h, top[2] + uz * w]
      tri([low, left, high], 1)
      tri([low, high, right], 1)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(position, 3))
  g.setAttribute("grain", new Float32BufferAttribute(grain, 1))
  return g
}

type Look = {
  low: string
  mid: string
  high: string
  stalks: number
  spread: number
  ear: number
  width: number
  /** Part de lumière gagnée quand le moulin se réveille. */
  wake: number
}

/** Blé, herbe ou roseaux : beaucoup de touffes pour un seul dessin. */
export function blades(tufts: Tuft[], look: Look) {
  const material = new ShaderMaterial({
    side: DoubleSide,
    uniforms: {
      ...breeze,
      low: { value: new Color(look.low) },
      mid: { value: new Color(look.mid) },
      high: { value: new Color(look.high) },
      wake: { value: look.wake },
      mill: { value: new Vector3(MILL_SPOT.x, 0, MILL_SPOT.z) },
      haze: { value: new Color(FOG.color) },
      density: { value: FOG.density },
    },
    vertexShader: /* glsl */ `
      uniform float time, lit;
      uniform vec3 player, mill;
      attribute float grain;
      varying float rise, gust, away, ear, awake, front;
      void main() {
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        rise = clamp(position.y, 0.0, 1.3);
        ear = grain;
        float phase = dot(w.xz, vec2(0.13, 0.08)) - time * 1.4 + sin(w.z * 0.06 + time * 0.2) * 1.6;
        gust = sin(phase) * 0.5 + 0.5;
        float bend = rise * rise;
        w.xz += vec2(0.42, 0.16) * bend * (gust * gust + 0.12 * sin(time * 5.0 + w.x * 3.0 + w.z));
        // Les tiges s'écartent devant la lanterne.
        vec3 off = w.xyz - player;
        float push = smoothstep(4.2, 0.6, length(off)) * bend;
        w.xz += normalize(off.xz + 0.001) * push * 1.3;
        w.y -= push * 0.55;
        float d = distance(w.xz, mill.xz);
        awake = smoothstep(lit + 3.0, lit - 6.0, d);
        front = smoothstep(7.0, 0.0, abs(d - lit)) * step(1.0, lit);
        vec4 mv = viewMatrix * w;
        away = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 low, mid, high, haze;
      uniform float density, wake;
      varying float rise, gust, away, ear, awake, front;
      void main() {
        vec3 c = mix(low, mid, smoothstep(0.05, 0.75, rise));
        c = mix(c, high, max(ear * 0.85, smoothstep(0.72, 1.05, rise)));
        // La houle du vent passe en bandes claires.
        c *= 0.78 + smoothstep(0.45, 0.8, gust) * 0.42;
        c *= mix(0.86, 1.12, awake * wake);
        c += vec3(0.6, 0.30, 0.06) * front * rise * 0.3 * wake;
        float fog = 1.0 - exp(-density * density * away * away);
        // Transparence basse : pas de trait d'encre sur des brins si fins.
        gl_FragColor = vec4(mix(c, haze, fog), 0.12);
      }`,
  })
  const mesh = new InstancedMesh(
    tuft(look.stalks, look.spread, look.ear, look.width),
    material,
    tufts.length,
  )
  const o = new Object3D()
  tufts.forEach((t, i) => {
    o.position.set(t.x, t.y, t.z)
    o.rotation.y = t.turn
    o.scale.setScalar(t.size)
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
  })
  mesh.computeBoundingSphere()
  return mesh
}
