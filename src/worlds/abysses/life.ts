import {
  AdditiveBlending,
  type BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  type Object3D,
  PlaneGeometry,
  ShaderMaterial,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { crab, reefFish, seahorse, turtle } from "../../world/actors"
import { fin, hologram, hull } from "../../world/creatures"
import { Crowd } from "../../world/motion"
import { painted } from "../../world/paint"
import { AMBER, CYAN, PINK } from "../../world/palette"
import { seeded } from "../../world/random"
import { lathe } from "../../world/shapes"
import { seabed } from "./plan"

/** Méduse : cloche nervurée qui bat, tentacules qui traînent. */
function jellyShape() {
  const bell = lathe(
    [
      [0.98, -0.1],
      [1, 0.05],
      [0.94, 0.35],
      [0.74, 0.66],
      [0.42, 0.86],
      [0, 0.93],
    ],
    28,
  )
  const inner = lathe(
    [
      [0.55, 0],
      [0.42, 0.3],
      [0, 0.5],
    ],
    14,
  )
  const parts: BufferGeometry[] = [bell, inner]
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2
    const long = i % 2 ? 2.6 : 3.8
    const r = i % 2 ? 0.92 : 0.4
    const strip = new PlaneGeometry(i % 2 ? 0.05 : 0.2, long, 1, 14).translate(0, -long / 2, 0)
    parts.push(strip.rotateY(a).translate(Math.cos(a) * r, 0, Math.sin(a) * r))
  }
  for (const p of parts) p.deleteAttribute("uv")
  return mergeGeometries(parts)
}

function jellyMaterial(tint: string, accent: string, phase: number) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      tint: { value: new Color(tint) },
      accent: { value: new Color(accent) },
      phase: { value: phase },
    },
    vertexShader: /* glsl */ `
      uniform float time, phase;
      varying vec3 at, n, view;
      void main() {
        vec3 p = position;
        float beat = sin(time * 1.9 + phase);
        // La cloche se referme en montant, les tentacules suivent avec retard.
        p.xz *= 1.0 + beat * 0.13 * smoothstep(0.9, -0.1, p.y);
        p.y += beat * 0.06 * p.y;
        float tail = max(-p.y, 0.0);
        p.x += sin(time * 1.4 + phase - tail * 1.8 + position.z * 3.0) * tail * 0.16;
        p.z += cos(time * 1.2 + phase - tail * 1.6 + position.x * 3.0) * tail * 0.16;
        at = position;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        n = normalMatrix * normal;
        view = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 tint, accent;
      varying vec3 at, n, view;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(n), normalize(view))), 1.4);
        float bell = step(-0.12, at.y);
        float ribs = smoothstep(0.82, 0.97, abs(sin(atan(at.z, at.x) * 8.0))) * 0.4 * smoothstep(0.93, 0.4, at.y);
        float hem = smoothstep(0.12, 0.0, abs(at.y)) * 0.7;
        float spots = smoothstep(0.8, 0.9, sin(atan(at.z, at.x) * 11.0) * sin(at.y * 16.0)) * 0.7;
        vec3 c = mix(tint, accent, smoothstep(0.2, 0.9, at.y));
        vec3 head = c * (0.14 + rim * 0.62 + ribs + hem * 0.8) + accent * spots * 0.8;
        vec3 tail = mix(tint, accent, 0.3) * 0.6 * smoothstep(-3.8, 0.0, at.y);
        gl_FragColor = vec4(mix(tail, head, bell), 1.0);
      }`,
  })
}

const manta = () =>
  mergeGeometries([
    hull(
      (t) => ({
        x: -2.6 + t * 5.4,
        y: 0,
        w: 0.05 + Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.8 * 1.5,
        h: 0.05 + Math.sin(Math.PI * Math.min(1, t * 1.05)) * 0.5,
      }),
      20,
      12,
    ),
    ...[-1, 1].flatMap((s) => [
      fin(
        (t) => [
          -1.9 + t ** 1.4 * 3.4,
          Math.sin(t * 2) * 0.35,
          s * (0.5 + t * 5.6),
          1.6 + t * 0.7 - t * t * 0.5,
          Math.sin(t * 2) * 0.35,
          s * (0.5 + t * 5.6),
        ],
        12,
      ),
      fin(
        (t) => [
          -2.5 - t * 1.1,
          -0.1,
          s * (0.55 + t * 0.12),
          -2.2 - t * 1.1,
          -0.1,
          s * (0.9 - t * 0.1),
        ],
        4,
      ),
    ]),
    fin((t) => [2.6 + t * 5, 0, 0.06 * (1 - t), 2.6 + t * 5, 0.02, -0.06 * (1 - t)], 8),
  ])

type Jelly = {
  mesh: Mesh<ReturnType<typeof jellyShape>, ShaderMaterial>
  x: number
  y: number
  z: number
  phase: number
}
type Fish = { school: number; a: number; r: number; y: number; k: number }

export class SeaLife {
  readonly object = new Group()
  private jellies: Jelly[] = []
  private mantas = [
    {
      mesh: new Mesh(manta(), hologram("#3a6bff", CYAN, 1.2, 9)),
      r: 27,
      y: 21,
      speed: 0.11,
      phase: 0,
      size: 1.7,
    },
    {
      mesh: new Mesh(manta(), hologram("#8a4aff", PINK, 1.2, 9)),
      r: 48,
      y: 15,
      speed: -0.08,
      phase: 2,
      size: 1.2,
    },
  ]
  private crowds: Crowd[] = []
  private party = 0
  private swimmers: Fish[] = []

  constructor() {
    const random = seeded(55)
    const shape = jellyShape()
    const tones = [
      [PINK, "#ffc0e8"],
      [CYAN, "#b0fff0"],
      ["#8a5aff", PINK],
      ["#ff8a4a", "#ffe0a0"],
    ]
    for (let i = 0; i < 20; i++) {
      const [tint, accent] = tones[i % tones.length]
      const phase = random.range(0, 6)
      const mesh = new Mesh(shape, jellyMaterial(tint, accent, phase))
      // La première est la doyenne : immense, au-dessus de l'allée.
      const a = random.range(0, 6.3)
      const d = random.range(13, 62)
      const jelly =
        i === 0
          ? { x: -19, y: 23, z: 12 }
          : i === 1
            ? { x: 11, y: 12, z: 38 }
            : { x: Math.cos(a) * d, y: random.range(9, 30), z: Math.sin(a) * d }
      mesh.scale.setScalar(i === 0 ? 6.5 : random.range(0.9, 2.6))
      mesh.frustumCulled = false
      this.jellies.push({ mesh, phase, ...jelly })
      this.object.add(mesh)
    }
    for (const m of this.mantas) {
      m.mesh.scale.setScalar(m.size)
      m.mesh.frustumCulled = false
      this.object.add(m.mesh)
    }

    const count = 420
    const schools = [AMBER, "#ff6a7a", CYAN, "#c9b0ff", "#ffe08a", "#ff9a4a"]
    for (let i = 0; i < count; i++) {
      const school = i % schools.length
      this.swimmers.push({
        school,
        a: random.range(-0.26, 0.26),
        r: random.range(-1.8, 1.8),
        y: random.range(-1.4, 1.4),
        k: random.range(0.7, 1.5),
      })
    }
    // Trois espèces : effilée, ronde, et haute comme un voile ; deux bancs chacune
    const swim = { size: 0.42, waves: 5, speed: 11, from: -0.25 }
    const scales = painted({ both: true, grain: 0.3, swim, emissive: "#5a4a70" })
    const kinds = [
      reefFish(0.15, "#ffffff", 0.95),
      reefFish(0.27, "#3a2a68"),
      reefFish(0.38, "#ffe08a", 0.7),
    ]
    for (const [k, shape] of kinds.entries()) {
      const mine = this.swimmers.filter((s) => s.school % 3 === k)
      this.crowds.push(
        new Crowd(shape, scales, mine.length, (i, time, o) => this.school(mine[i], time, o), {
          tones: [schools[k], schools[k + 3]],
          heading: true,
          front: -1,
        }),
      )
    }
    const alive = painted({ both: true, grain: 0.5, joints: true })
    this.crowds.push(
      new Crowd(
        turtle(),
        alive,
        5,
        (i, time, o) => {
          const a = (time * 0.055 + i * 1.3) * (i % 2 ? -1 : 1)
          const r = 19 + i * 8
          o.position.set(
            Math.sin(a) * r,
            12 + i * 2.6 + Math.sin(time * 0.3 + i) * 2,
            Math.cos(a) * r,
          )
          o.scale.setScalar(1.25 + (i % 3) * 0.35)
        },
        { heading: true },
      ),
      new Crowd(crab(), alive, 26, (i, time, o) => {
        // En crabe : il longe un petit segment, face à l'allée
        const a = i * 2.4
        const r = 11 + ((i * 7) % 46)
        const walk = Math.sin(time * 0.35 + i) * 3 + Math.sin(time * 0.9 + i * 2) * 0.8
        const x = Math.cos(a) * r - Math.sin(a) * walk
        const z = Math.sin(a) * r + Math.cos(a) * walk
        o.position.set(x, seabed(x, z), z)
        o.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a))
        o.scale.setScalar(0.9 + (i % 4) * 0.22)
      }),
      new Crowd(
        seahorse(),
        alive,
        16,
        (i, time, o) => {
          // Par couples, dans les algues et le long de l'allée
          const pair = Math.floor(i / 2)
          const x = pair % 2 ? 30 + pair * 1.8 : (pair % 4 ? 1 : -1) * 9.5
          const z = pair % 2 ? 26 + pair * 2 : 14 + pair * 5.5
          const turn = time * 0.35 + (i % 2) * Math.PI
          o.position.set(
            x + Math.cos(turn) * 0.9,
            seabed(x, z) + 3.2 + Math.sin(time * 1.1 + i * 1.6) * 0.7,
            z + Math.sin(turn) * 0.9,
          )
          o.rotation.y = -turn
          o.scale.setScalar(0.9 + (i % 3) * 0.2)
        },
        { tones: ["#ffb04a", "#ff7ab0", "#8ad8ff", "#c8a0ff"] },
      ),
    )
    for (const c of this.crowds) this.object.add(c.object)
  }

  update(time: number, party: number) {
    this.party = party
    for (const c of this.crowds) c.update(time)
    for (const { mesh, phase, x, y, z } of this.jellies) {
      mesh.position.set(
        x + Math.sin(time * 0.13 + phase) * 3,
        y + Math.sin(time * 0.22 + phase * 2) * 2,
        z + Math.cos(time * 0.11 + phase) * 3,
      )
      mesh.rotation.set(
        Math.sin(time * 0.3 + phase) * 0.14,
        time * 0.05,
        Math.cos(time * 0.26 + phase) * 0.14,
      )
      mesh.material.uniforms.time.value = time
    }
    for (const m of this.mantas) {
      const a = time * m.speed + m.phase
      const r = m.r * (1 - party * 0.45)
      m.mesh.position.set(
        Math.sin(a) * r,
        m.y + Math.sin(time * 0.35 + m.phase) * 3,
        Math.cos(a) * r,
      )
      m.mesh.rotation.set(0, a + (m.speed > 0 ? Math.PI : 0), 0)
      m.mesh.material.uniforms.time.value = time
    }
  }

  /** Bancs : six rondes, chacune son rayon, sa hauteur et son allure. */
  private school(fish: Fish, time: number, o: Object3D) {
    const { school, k } = fish
    const way = school % 2 ? 1 : -1
    const ring = [15, 24, 33, 11, 46, 58][school] * (1 - this.party * 0.3)
    const a = time * (0.16 - school * 0.015) * way + school * 1.3 + fish.a
    // Chacun s'écarte et revient, le banc respire.
    const r = ring + fish.r * (1 + Math.sin(time * 0.6 + school) * 0.35) + Math.sin(a * 3) * 2.4
    const x = Math.sin(a) * r
    const z = Math.cos(a) * r
    const y = [6, 10, 5, 17, 9, 7][school] + fish.y + Math.sin(a * 2 + school) * 2
    o.position.set(x, Math.max(y, seabed(x, z) + 1), z)
    o.scale.setScalar(k * 1.15)
  }
}
