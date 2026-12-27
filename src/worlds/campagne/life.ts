import {
  BoxGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { Batch } from "../../world/build"
import { painted } from "../../world/paint"
import { AMBER, CREAM, INK } from "../../world/palette"
import { seeded } from "../../world/random"
import { lathe, lump } from "../../world/shapes"
import { BALLOON, BRIDGE, BUILDINGS, FARM, height, river } from "./plan"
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
  const flame = new Batch().ball(0.42, "#ffb040", [0, -5.9, 0], 2.6, 1.6)
  group.add(
    new Mesh(skin, painted({ both: true, grain: 0.8, emissive: "#4a2418" })),
    new Mesh(body.geometry(), painted({ grain: 1 })),
    new Mesh(flame.geometry(), new MeshBasicMaterial({ vertexColors: true })),
  )
  return group
}

function sheep() {
  const b = new Batch()
  b.shaded(lump(0.8, 2, 0.22, 3, 0.8).scale(1.3, 1, 1).translate(0, 1, 0), "#c0a0c0", "#fff4e4")
  b.ball(0.33, "#4a3050", [1.05, 1.25, 0], 1, 1.15)
  b.ball(0.26, "#fff4e4", [0.95, 1.55, 0])
  for (const s of [-1, 1]) {
    b.box([0.12, 0.1, 0.34], "#4a3050", [0.98, 1.36, s * 0.36], [s * 0.4, 0, 0])
    for (const x of [-0.5, 0.5]) b.box([0.16, 0.7, 0.16], "#4a3050", [x, 0.3, s * 0.3])
  }
  return b.geometry()
}

/** Cygne de papier, une bougie sur le dos. */
function swan() {
  const b = new Batch()
  b.shaded(
    lump(0.62, 2, 0.06, 1, 0.55).scale(1.5, 1, 0.95).translate(0, 0.25, 0),
    "#c8a8d0",
    "#fff8ee",
  )
  for (const s of [-1, 1])
    b.box([1, 0.5, 0.08], "#fff0e4", [-0.25, 0.55, s * 0.42], [s * 0.4, 0, 0.3])
  b.tube(0.09, 0.15, 0.95, "#fff4ea", [0.85, 0.8, 0], [0, 0, 0.15])
  b.ball(0.17, "#fff4ea", [0.86, 1.3, 0])
  b.tube(0.02, 0.08, 0.28, "#ff8a3a", [1.08, 1.26, 0], [0, 0, -1.6], 1, 6)
  return b.geometry()
}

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
  private birds: InstancedMesh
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

    const flock = new InstancedMesh(sheep(), matte, 15)
    const o = this.dummy
    for (let i = 0; i < flock.count; i++) {
      const x = FARM.x - 17 + random.range(-6, 6)
      const z = FARM.z - 3 + random.range(-6, 6)
      o.position.set(x, height(x, z) - 0.05, z)
      o.rotation.set(0, random.range(0, 6.3), 0)
      o.scale.setScalar(i % 4 ? random.range(0.85, 1.1) : 0.6)
      o.updateMatrix()
      flock.setMatrixAt(i, o.matrix)
    }
    flock.computeBoundingSphere()
    this.object.add(flock)

    this.swans = new InstancedMesh(swan(), matte, 7)
    this.lights = new InstancedMesh(
      lump(0.2, 2, 0, 1, 1.4),
      new MeshBasicMaterial({ color: new Color(AMBER).multiplyScalar(2) }),
      7,
    )
    const wing = (s: number) =>
      new BoxGeometry(0.7, 0.03, 0.22).translate(s * 0.35, 0, 0).rotateZ(s * 0.42)
    this.birds = new InstancedMesh(
      mergeGeometries([wing(1), wing(-1)]),
      new MeshLambertMaterial({ color: "#4a2a58", emissive: "#2a1838" }),
      36,
    )
    this.smoke = new InstancedMesh(
      lump(0.7, 2, 0.25, 6),
      painted({ vertexColors: false, color: "#ffd8c8", grain: 0.5 }),
      16,
    )
    for (const m of [this.swans, this.lights, this.birds, this.smoke]) {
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
    for (let i = 0; i < this.birds.count; i++) {
      const group = i % 2
      const rank = Math.floor(i / 2)
      const s = rank % 2 ? 1 : -1
      const a = time * (0.08 + group * 0.03) + group * 2.6 - Math.ceil(rank / 2) * 0.035
      const r = 34 + group * 22 + s * Math.ceil(rank / 2) * 0.9
      o.position.set(Math.sin(a) * r, 21 + group * 7 + Math.sin(time + i) * 0.4, Math.cos(a) * r)
      o.rotation.set(0, a + Math.PI / 2, 0)
      o.scale.set(1, 1 + Math.sin(time * 9 + i * 1.3) * 0.8, 1)
      o.updateMatrix()
      this.birds.setMatrixAt(i, o.matrix)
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
    for (const m of [this.swans, this.lights, this.birds, this.smoke])
      m.instanceMatrix.needsUpdate = true
  }
}
