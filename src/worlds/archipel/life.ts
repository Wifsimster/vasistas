import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Vector3,
} from "three"
import { bird, person, reefFish } from "../../world/actors"
import { Batch } from "../../world/build"
import { fin, hull } from "../../world/creatures"
import { Crowd } from "../../world/motion"
import { painted } from "../../world/paint"
import { AMBER, CREAM, CYAN, INK, PINK } from "../../world/palette"
import { seeded } from "../../world/random"
import { branch, lathe } from "../../world/shapes"
import { CLOUDS, ISLANDS } from "./plan"

/** Navire volant : ballon en forme de carpe, nacelle de bois. */
function airship(body: readonly [string, string], accent: string) {
  const solid = new Batch({ joints: true })
  const glow = new Batch()
  const koi = hull(
    (t) => {
      const bulk =
        t < 0.3
          ? Math.sin((t / 0.3) * Math.PI * 0.5) ** 0.6
          : Math.cos(((t - 0.3) / 0.7) * Math.PI * 0.5) ** 0.75
      return { x: -8 + t * 16, y: 0, w: 0.1 + bulk * 2.7, h: 0.1 + bulk * 3 }
    },
    26,
    20,
  )
  solid.shaded(koi, body[0], body[1])
  // Bandes d'écailles
  for (let k = 1; k < 7; k++) {
    const t = k / 7.6
    const bulk =
      t < 0.3
        ? Math.sin((t / 0.3) * Math.PI * 0.5) ** 0.6
        : Math.cos(((t - 0.3) / 0.7) * Math.PI * 0.5) ** 0.75
    const band = new CylinderGeometry(1, 1, 0.3, 24, 1, true)
      .rotateZ(Math.PI / 2)
      .scale(1, 0.13 + bulk * 3.02, 0.13 + bulk * 2.72)
      .translate(-8 + t * 16, 0, 0)
    solid.shaded(band, accent, accent)
  }
  for (const s of [-1, 1]) {
    glow.ball(0.5, CREAM, [-6.3, 0.7, s * 1.75], 1.4)
    solid.ball(0.27, INK, [-6.65, 0.75, s * 2.05])
    // Queue qui balaie, nageoires qui rament
    solid.joint([7, 0, 0], [1, 0.42, 0, 1.5])
    solid.shaded(
      fin((t) => [7 + t * 5, s * t * 3.4, 0, 7 + t * 3, s * t * 0.7, 0]),
      body[0],
      accent,
    )
    solid.joint([-1.5, -1, s * 2.3], [0, 0.34, s > 0 ? 0 : Math.PI, 1.5])
    solid.shaded(
      fin((t) => [
        -3.6 + t * 2.6,
        -1 - t * 1.2,
        s * (2.3 + t * 2.8),
        -1 + t * 2.4,
        -1.2 - t * 0.9,
        s * (2.3 + t * 2.2),
      ]),
      body[0],
      accent,
    )
  }
  solid.joint([0, 2.8, 0], [0, 0.14, 1, 1.5])
  solid.shaded(
    fin((t) => [-3.5 + t * 7, 2.8 - t * 0.4, 0, -2.4 + t * 8, 2.9 + Math.sin(t * 3.1) * 2, 0]),
    accent,
    body[1],
  )
  // Hélice de poupe
  solid.joint([3.35, -5.2, 0], [0, 0, 0, 7])
  for (const a of [0, 1.571]) solid.box([0.08, 2.1, 0.34], accent, [3.35, -5.2, 0], [a, 0, 0])
  solid.joint()
  // Nacelle
  solid.shaded(
    lathe(
      [
        [0, -1],
        [0.9, -0.85],
        [1.3, -0.2],
        [1.4, 0.3],
        [1.25, 0.3],
        [1.15, -0.1],
        [0, -0.3],
      ],
      16,
    )
      .scale(2.6, 1, 1)
      .translate(-0.5, -5.4, 0),
    "#5a2440",
    "#d0785a",
  )
  solid.box([2.4, 1.2, 1.5], "#e8b0a0", [0.4, -4.7, 0])
  solid.box([3, 0.16, 2.1], "#3f8ab0", [0.4, -4, 0])
  for (const s of [-1, 1])
    for (const x of [-0.3, 0.4, 1.1])
      glow.box([0.5, 0.6, 0.06], AMBER, [x, -4.65, s * 0.77], undefined, 1.5)
  for (const x of [-3.6, 2.7])
    for (const s of [-1, 1])
      solid.shaded(
        branch(
          [new Vector3(x, -5.1, s * 0.9), new Vector3(x * 1.1, -2, s * 1.9)],
          0.05,
          0.05,
          4,
          2,
        ),
        INK,
        INK,
      )
  for (let k = 0; k < 6; k++)
    glow.ball(0.22, k % 2 ? "#ff6a3a" : AMBER, [-3.4 + k * 1.25, -4.55, 1.45], 2)
  const group = new Group()
  group.add(
    new Mesh(solid.geometry(), painted({ both: true, joints: true })),
    new Mesh(glow.geometry(), new MeshBasicMaterial({ vertexColors: true })),
  )
  return group
}

/** Îles habitées, et mâts aux carpes de tissu (pied du mât). */
const HOMES = [0, 1, 0, 2, 6, 0, 10]
const MASTS = [
  [1, 0.72, 0.5],
  [2, -0.7, 0.45],
  [10, 0.6, 0.6],
  [0, 0.62, 0.62],
].map(([i, u, v]) => {
  const { x, y, z, r } = ISLANDS[i]
  return [x + u * r, y, z + v * r] as const
})

export class SkyLife {
  readonly object = new Group()
  private ships = [
    {
      mesh: airship(["#b0243f", "#ff7a4a"], CREAM),
      r: 36,
      y: 17,
      speed: 0.05,
      phase: 0.9,
      size: 1,
    },
    {
      mesh: airship(["#1f5a8a", "#4fc0c0"], "#ffe0c0"),
      r: 60,
      y: 27,
      speed: -0.036,
      phase: 2.4,
      size: 1.25,
    },
    {
      mesh: airship(["#5a2a8a", "#d07ad0"], AMBER),
      r: 78,
      y: 4,
      speed: 0.03,
      phase: 4.4,
      size: 1.1,
    },
  ]
  private lanterns: InstancedMesh
  private drift: { x: number; z: number; y: number; k: number }[] = []
  private crowds: Crowd[]
  private dummy = new Object3D()

  constructor() {
    const random = seeded(88)
    for (const s of this.ships) {
      s.mesh.scale.setScalar(s.size)
      this.object.add(s.mesh)
    }
    // Lanternes célestes qui montent des nuages
    const paper = lathe(
      [
        [0.34, -0.55],
        [0.42, -0.4],
        [0.62, 0.35],
        [0.5, 0.62],
        [0, 0.74],
      ],
      10,
    )
    const heat = Array.from({ length: paper.attributes.position.count }, (_, i) => {
      const t = Math.min(Math.max((paper.attributes.position.getY(i) + 0.55) / 1.3, 0), 1)
      return new Color("#ffc860").multiplyScalar(1.5).lerp(new Color("#ff5a3a"), t).toArray()
    }).flat()
    paper.setAttribute("color", new Float32BufferAttribute(heat, 3))
    const count = 190
    this.lanterns = new InstancedMesh(
      paper,
      new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }),
      count,
    )
    this.lanterns.frustumCulled = false
    for (let i = 0; i < count; i++) {
      const a = random.range(0, 6.3)
      const d = random.range(20, 105)
      this.drift.push({
        x: Math.cos(a) * d,
        z: Math.sin(a) * d,
        y: random.range(0, 75),
        k: random.range(0.6, 1.3),
      })
      this.lanterns.setColorAt(
        i,
        new Color(random.pick(["#ffffff", "#ffffff", "#ffd0e0", "#c0f0ff"])),
      )
    }
    const alive = painted({ both: true, grain: 0.5, joints: true })
    this.crowds = [
      // Grues en vol, par trois formations en V
      new Crowd(
        bird("#fff4ea", "#3a2a4a", 0.45),
        alive,
        39,
        (i, time, o) => {
          const flock = i % 3
          const rank = Math.floor(i / 3)
          const s = rank % 2 ? 1 : -1
          const file = Math.ceil(rank / 2)
          const a = time * (0.09 + flock * 0.02) + flock * 2.1 - file * 0.045
          const r = 30 + flock * 17 + s * file * 1.5
          o.position.set(
            Math.sin(a) * r,
            16 + flock * 6 + Math.sin(time * 1.1 + i) * 0.5,
            Math.cos(a) * r,
          )
          o.scale.setScalar(1.25)
        },
        { heading: true },
      ),
      // Habitants : ils font le tour de leur île, une lampe à la main
      new Crowd(
        person("lantern", 4.6),
        alive,
        34,
        (i, time, o) => {
          const home = ISLANDS[HOMES[i % HOMES.length]]
          const way = i % 2 ? 1 : -1
          const a = time * (0.55 / home.r) * way + i * 2.1
          const r = home.r * (home.kind === "cherry" ? 0.72 : 0.9)
          o.position.set(home.x + Math.sin(a) * r, home.y + 0.1, home.z + Math.cos(a) * r)
          o.scale.setScalar(0.85)
        },
        { heading: true, tones: [PINK, CYAN, AMBER, "#c9a6ff", CREAM, "#8affc9"] },
      ),
      // Carpes de tissu, trois par mât, qui claquent au vent
      new Crowd(
        reefFish(0.3, CREAM, 1.7),
        painted({
          both: true,
          grain: 0.4,
          swim: { size: 0.3, waves: 2.6, speed: 6, from: -0.8 },
          emissive: "#4a2038",
        }),
        MASTS.length * 3,
        (i, time, o) => {
          const [x, y, z] = MASTS[Math.floor(i / 3)]
          o.position.set(x + 0.95, y + 6 - (i % 3) * 1.15, z)
          o.rotation.set(0, Math.PI / 2 + Math.sin(time * 0.7 + i * 0.4) * 0.3, 0)
          o.position.x = x + Math.sin(o.rotation.y) * 0.95
          o.position.z = z + Math.cos(o.rotation.y) * 0.95
          o.scale.setScalar(1.15 - (i % 3) * 0.16)
        },
        { tones: ["#e0324e", "#2a8ad0", "#ff9a3a"] },
      ),
    ]
    const poles = new Batch()
    for (const [x, y, z] of MASTS) {
      poles.tube(0.05, 0.08, 6.6, INK, [x, y + 3.3, z], undefined, 1, 6)
      poles.ball(0.16, AMBER, [x, y + 6.7, z])
    }
    this.object.add(new Mesh(poles.geometry(), painted()), ...this.crowds.map((c) => c.object))
    this.object.add(this.lanterns)
    for (const [k, color] of [PINK, CYAN, AMBER].entries()) this.object.add(this.kite(color, k))
  }

  /** Cerf-volant attaché à une île. */
  private kite(color: string, k: number) {
    const b = new Batch()
    const at = [new Vector3(-27, 14, 42), new Vector3(31, 21, 38), new Vector3(52, 13, 6)][k]
    const root = [new Vector3(-22, -3, 38), new Vector3(27, 3, 34), new Vector3(46, -4, 2)][k]
    b.shaded(
      new BoxGeometry(2, 2, 0.06)
        .rotateZ(Math.PI / 4)
        .scale(0.9, 1.25, 1)
        .translate(...at.toArray()),
      color,
      CREAM,
    )
    b.box([0.08, 3.4, 0.1], INK, at.toArray()).box([2.4, 0.08, 0.1], INK, at.toArray())
    const tail = Array.from({ length: 7 }, (_, i) =>
      at.clone().add(new Vector3(Math.sin(i * 1.3) * 0.6, -1.7 - i * 0.8, 0)),
    )
    b.shaded(branch(tail, 0.05, 0.03, 4, 14), color, color)
    for (const p of tail.slice(1)) b.box([0.7, 0.26, 0.06], color, p.toArray(), [0, 0, 0.4])
    b.shaded(
      branch(
        [
          root,
          root
            .clone()
            .lerp(at, 0.5)
            .add(new Vector3(0, -1.6, 0)),
          at,
        ],
        0.025,
        0.025,
        3,
        12,
      ),
      CREAM,
      CREAM,
    )
    return new Mesh(b.geometry(), painted({ both: true }))
  }

  update(time: number, party: number, glass: Vector3) {
    for (const s of this.ships) {
      const a = time * s.speed + s.phase
      s.mesh.position.set(
        Math.sin(a) * s.r,
        s.y + Math.sin(time * 0.3 + s.phase) * 1.5,
        Math.cos(a) * s.r,
      )
      s.mesh.rotation.set(0, a + (s.speed > 0 ? Math.PI : 0), Math.sin(time * 0.4 + s.phase) * 0.04)
    }
    const o = this.dummy
    this.drift.forEach((l, i) => {
      // À la fin de la partie, elles montent toutes plus vite, serrées autour de l'arbre.
      const y = CLOUDS + 2 + ((l.y + time * 0.55 * l.k * (1 + party)) % 75)
      const near = 1 - party * 0.45
      o.position.set(
        l.x * near + Math.sin(time * 0.2 + i) * 1.4,
        y,
        l.z * near + Math.cos(time * 0.17 + i) * 1.4,
      )
      o.rotation.set(Math.sin(time * 0.5 + i) * 0.12, 0, Math.cos(time * 0.4 + i) * 0.12)
      // Trop près de la vitre, une lanterne masquerait tout : elle s'efface.
      o.scale.setScalar(l.k * Math.min(Math.max((o.position.distanceTo(glass) - 8) / 8, 0), 1))
      o.updateMatrix()
      this.lanterns.setMatrixAt(i, o.matrix)
    })
    this.lanterns.instanceMatrix.needsUpdate = true
    for (const c of this.crowds) c.update(time)
  }
}
