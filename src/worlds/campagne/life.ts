import {
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Vector3,
} from "three"
import { bird, butterfly, cow, dog, hen, person, sheep } from "../../world/actors"
import { Batch } from "../../world/build"
import { Crowd } from "../../world/motion"
import { painted } from "../../world/paint"
import { AMBER, CREAM, INK } from "../../world/palette"
import { seeded } from "../../world/random"
import { lathe, lump } from "../../world/shapes"
import { deckAt } from "./buildings"
import { BALLOON, BRIDGE, BUILDINGS, FARM, height, PATH, river } from "./plan"
import { WOOD } from "./tones"

/** Montgolfière à fuseaux de couleur, éclairée de l'intérieur. */
function balloon(colors: string[]) {
  const group = new Group()
  const skin = lathe(
    [
      [1, -5.6],
      [1.5, -5],
      [3.2, -2.9],
      [4.7, -0.6],
      [5, 1.3],
      [4.5, 3.1],
      [3.1, 4.6],
      [1.4, 5.4],
      [0, 5.6],
    ],
    24,
  ).toNonIndexed()
  const at = skin.attributes.position
  const tones: number[] = []
  const tone = new Color()
  for (let i = 0; i < at.count; i += 3) {
    // Couleur du triangle : le fuseau de son milieu
    const x = at.getX(i) + at.getX(i + 1) + at.getX(i + 2)
    const z = at.getZ(i) + at.getZ(i + 1) + at.getZ(i + 2)
    const slice = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 12)
    for (let k = 0; k < 3; k++) {
      const warm = 1.15 - (at.getY(i + k) + 5.6) * 0.055
      tone.set(colors[slice % colors.length]).multiplyScalar(warm)
      tones.push(...tone.toArray())
    }
  }
  skin.setAttribute("color", new Float32BufferAttribute(tones, 3))
  skin.computeVertexNormals()
  const body = new Batch()
  body.box([1.7, 1.2, 1.7], "#b0643c", [0, -8.2, 0])
  body.box([1.9, 0.18, 1.9], WOOD, [0, -7.6, 0])
  for (let k = 0; k < 4; k++) body.box([1.75, 0.07, 1.75], "#7a3a34", [0, -8.7 + k * 0.28, 0])
  for (const x of [-0.75, 0.75])
    for (const z of [-0.75, 0.75])
      body.cable([x, -7.6, z], [x * 1.25, -5.4, z * 1.25], 0, INK, 0.035)
  const flame = new Batch().ball(0.42, "#ffb040", [0, 0.6, 0], 2.6, 1.6)
  group.add(
    new Mesh(skin, painted({ both: true, grain: 0.8, emissive: "#4a2418" })),
    new Mesh(body.geometry(), painted({ grain: 1 })),
    new Mesh(flame.geometry(), new MeshBasicMaterial({ vertexColors: true })),
  )
  group.children[2].position.y = -6.5
  return group
}

/** Cygne de papier, une bougie sur le dos. */
function swan() {
  const b = new Batch({ joints: true })
  b.shaded(
    lump(0.62, 2, 0.06, 1, 0.55).scale(1.5, 1, 0.95).translate(0, 0.25, 0),
    "#c8a8d0",
    "#fff8ee",
  )
  for (const s of [-1, 1])
    b.joint([-0.25, 0.4, s * 0.42], [0, 0.16, s > 0 ? 0 : Math.PI, 2.4]).box(
      [1, 0.5, 0.08],
      "#fff0e4",
      [-0.25, 0.55, s * 0.42],
      [s * 0.4, 0, 0.3],
    )
  // Le cou se balance au rythme de la nage
  b.joint([0.8, 0.35, 0], [2, 0.13, 0, 2.4])
  b.tube(0.09, 0.15, 0.95, "#fff4ea", [0.85, 0.8, 0], [0, 0, 0.15])
  b.ball(0.17, "#fff4ea", [0.86, 1.3, 0])
  b.tube(0.02, 0.08, 0.28, "#ff8a3a", [1.08, 1.26, 0], [0, 0, -1.6], 1, 6)
  return b.geometry()
}

const smooth = (t: number) => t * t * (3 - 2 * t)

export class ValleyLife {
  readonly object = new Group()
  private anchored = balloon(["#e0405a", "#ffd890", "#e0405a", "#2f8a98"])
  private guests = [
    { mesh: balloon(["#3f6ab8", "#ffe0a0"]), x: -46, z: -52, y: 34, phase: 0.4 },
    { mesh: balloon(["#8a3a98", "#ff9a6a"]), x: 66, z: -16, y: 30, phase: 2 },
    { mesh: balloon(["#1f8a7a", "#ffc860"]), x: -58, z: 34, y: 28, phase: 3.3 },
    { mesh: balloon(["#ff7a4a", "#ffe8c0"]), x: 10, z: -70, y: 38, phase: 5 },
  ]
  private swans: InstancedMesh
  private lights: InstancedMesh
  private crowds: Crowd[]
  private smoke: InstancedMesh
  private dummy = new Object3D()

  constructor() {
    const random = seeded(52)
    const matte = painted({ both: true, grain: 0.7 })
    this.object.add(this.anchored)
    for (const g of this.guests) this.object.add(g.mesh)
    // Corde de la montgolfière amarrée
    const rope = new Batch().cable(
      [BALLOON.x, BALLOON.y - 8.5, BALLOON.z],
      [BALLOON.x - 5, height(BALLOON.x - 5, BALLOON.z + 7), BALLOON.z + 7],
      1.5,
      CREAM,
      0.05,
    )
    this.object.add(new Mesh(rope.geometry(), matte))

    const alive = painted({ both: true, grain: 0.5, joints: true })
    // Petite boucle au pas autour d'un point du pré
    const roam = (x: number, z: number, r: number, turn: number, target: Object3D) => {
      const px = x + Math.sin(turn) * r
      const pz = z + Math.cos(turn * 0.8) * r
      target.position.set(px, height(px, pz) - 0.03, pz)
    }
    const spots = Array.from({ length: 16 }, () => [random.range(-6, 6), random.range(-6, 6)])
    const curve = new CatmullRomCurve3(PATH.map(([x, z]) => new Vector3(x, 0, z)))
    const along = (t: number, side: number, target: Object3D) => {
      // Aller et retour sur le chemin, pont compris
      const k = 1 - Math.abs((((t % 2) + 2) % 2) - 1)
      const p = curve.getPointAt(Math.min(Math.max(k, 0.01), 0.96))
      const bridge = Math.abs(p.z - BRIDGE.z) < 3 && Math.abs(p.x - BRIDGE.x) < BRIDGE.half
      target.position.set(p.x, bridge ? deckAt(p.x) + 0.05 : height(p.x, p.z) + 0.09, p.z + side)
    }
    this.crowds = [
      new Crowd(
        sheep(),
        alive,
        16,
        (i, time, target) => {
          roam(FARM.x - 17 + spots[i][0], FARM.z - 3 + spots[i][1], 1.6, time * 0.11 + i, target)
          target.scale.setScalar(i % 4 ? 0.9 + (i % 3) * 0.08 : 0.55)
        },
        { heading: true },
      ),
      new Crowd(
        cow(),
        alive,
        6,
        (i, time, target) =>
          roam(
            [25, 29, -27, -34, -30, 22][i],
            [-6, 1, 20, 22, 15.5, 2][i],
            1.8,
            time * 0.06 + i,
            target,
          ),
        { heading: true },
      ),
      new Crowd(
        hen(),
        alive,
        13,
        (i, time, target) => {
          // Elles picorent, puis filent un peu plus loin
          const turn = Math.floor(time * 0.35 + i * 0.37) + smooth((time * 0.35 + i * 0.37) % 1)
          roam(FARM.x + 1 + (i % 5) * 1.1, FARM.z + 3 + (i % 3) * 1.3, 1.5, turn * 1.9 + i, target)
        },
        { heading: true, tones: ["#fff4e4", "#ff9a5a", "#ffd890", "#b8604a"] },
      ),
      // Promeneurs entre la ferme et le moulin, et un chien qui fait des allers-retours
      new Crowd(
        person("straw", 5.4),
        alive,
        5,
        (i, time, target) => along(time * 0.017 + i * 0.41, (i % 2) * 0.7 - 0.35, target),
        { heading: true, tones: ["#4a9ad0", "#ff8a6a", "#ffe08a", "#8ad0a0", "#c89aff"] },
      ),
      new Crowd(
        dog("#e8a060"),
        alive,
        2,
        (i, time, target) => {
          if (i) along(time * 0.017 + 0.41 + Math.sin(time * 0.7) * 0.03, 0.9, target)
          else {
            const a = time * 0.5
            const x = FARM.x - 17 + Math.sin(a) * 9.5
            const z = FARM.z - 3 + Math.cos(a) * 8.5
            target.position.set(x, height(x, z) + Math.abs(Math.sin(time * 9)) * 0.16, z)
          }
          target.scale.setScalar(1.15)
        },
        { heading: true },
      ),
      new Crowd(
        butterfly(),
        alive,
        90,
        (i, time, target) => {
          const a = i * 2.4
          const r = 6 + ((i * 11) % 58)
          const x =
            Math.cos(a) * r + Math.sin(time * 0.5 + i) * 2.6 + Math.sin(time * 1.7 + i) * 0.5
          const z = 18 + Math.sin(a) * r * 0.8 + Math.cos(time * 0.42 + i * 2) * 2.6
          const y = Math.max(height(x, z), 0) + 1.7 + Math.sin(time * 2.1 + i * 1.7) * 0.6
          target.position.set(x, y + (i % 3) * 0.4, z)
          target.scale.setScalar(1 + (i % 3) * 0.25)
        },
        {
          heading: true,
          tones: ["#ff8ac0", "#ffd04a", "#8ac8ff", "#ffffff", "#ff7a4a", "#c08aff"],
        },
      ),
      // Hirondelles, en cercles rapides au-dessus des blés
      new Crowd(
        bird("#4a3a78", "#ffb090", 0.05, 0.8),
        alive,
        30,
        (i, time, target) => {
          const group = i % 3
          const a = time * (0.22 + group * 0.05) * (group === 1 ? -1 : 1) + i * 0.33
          const r = 26 + group * 14 + Math.sin(a * 3 + i) * 5
          target.position.set(
            Math.sin(a) * r,
            15 + group * 5 + Math.sin(a * 4 + i) * 3.5,
            Math.cos(a) * r,
          )
        },
        { heading: true },
      ),
    ]
    for (const c of this.crowds) this.object.add(c.object)

    this.swans = new InstancedMesh(swan(), alive, 7)
    this.lights = new InstancedMesh(
      lump(0.2, 2, 0, 1, 1.4),
      new MeshBasicMaterial({ color: new Color(AMBER).multiplyScalar(2) }),
      7,
    )
    this.smoke = new InstancedMesh(
      lump(0.7, 2, 0.25, 6),
      painted({ vertexColors: false, color: "#ffd8c8", grain: 0.5 }),
      16,
    )
    for (const m of [this.swans, this.lights, this.smoke]) {
      m.frustumCulled = false
      this.object.add(m)
    }
  }

  update(time: number, party: number) {
    const o = this.dummy
    this.anchored.position.set(
      BALLOON.x + Math.sin(time * 0.3) * 0.5,
      BALLOON.y + Math.sin(time * 0.5) * 0.4,
      BALLOON.z,
    )
    this.anchored.rotation.y = Math.sin(time * 0.1) * 0.4
    // À la fête, les autres montgolfières s'élèvent de derrière les collines.
    for (const [i, g] of this.guests.entries()) {
      const rise = i < 2 ? 1 : party
      g.mesh.visible = rise > 0.01
      g.mesh.position.set(
        g.x + Math.sin(time * 0.05 + g.phase) * 8,
        g.y * rise - 8 * (1 - rise) + Math.sin(time * 0.35 + g.phase) * 0.8,
        g.z + Math.cos(time * 0.04 + g.phase) * 5,
      )
      g.mesh.rotation.y = time * 0.05 + g.phase
    }
    for (let i = 0; i < this.swans.count; i++) {
      // Ils descendent le courant, l'un derrière l'autre, puis repartent du fond.
      const z = ((time * 0.75 + i * 21) % 147) - 70
      const x = river(z) + Math.sin(i * 2.1) * 1.7
      const size =
        Math.min((z + 70) / 6, (77 - z) / 6, 1) * (Math.abs(z - BRIDGE.z) < 0.01 ? 0.99 : 1)
      o.position.set(x, Math.sin(time * 1.4 + i) * 0.04, z)
      o.rotation.set(0, Math.atan2(-1, river(z + 0.5) - river(z - 0.5)), 0)
      o.scale.setScalar(Math.max(size, 0.001))
      o.updateMatrix()
      this.swans.setMatrixAt(i, o.matrix)
      o.position.y += 0.95
      o.updateMatrix()
      this.lights.setMatrixAt(i, o.matrix)
    }
    for (const c of this.crowds) c.update(time)
    // Les brûleurs soufflent par bouffées.
    for (const [i, b] of [this.anchored, ...this.guests.map((g) => g.mesh)].entries()) {
      const puff = Math.max(Math.sin(time * 0.9 + i * 2), 0) ** 3
      b.children[2].scale.set(1, 0.7 + puff * 0.9 + Math.sin(time * 21 + i) * 0.08, 1)
    }
    const { house } = BUILDINGS
    for (let i = 0; i < this.smoke.count; i++) {
      const t = (time * 0.09 + i / this.smoke.count) % 1
      o.position.set(
        house.x + 3.4 + t * t * 7 + Math.sin(i * 2 + time * 0.5) * t,
        13 + t * 11,
        house.z + 0.6 + Math.sin(i * 3.1) * t,
      )
      o.rotation.set(i, i * 2, 0)
      o.scale.setScalar((0.35 + t * 1.5) * Math.min((1 - t) * 3, 1))
      o.updateMatrix()
      this.smoke.setMatrixAt(i, o.matrix)
    }
    for (const m of [this.swans, this.lights, this.smoke]) m.instanceMatrix.needsUpdate = true
  }
}
