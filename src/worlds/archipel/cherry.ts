import {
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Sprite,
  SpriteMaterial,
  type Texture,
  Vector3,
} from "three"
import { Batch } from "../../world/build"
import { painted } from "../../world/paint"
import { AMBER, CREAM, CYAN, PINK } from "../../world/palette"
import { seeded } from "../../world/random"
import { branch, grow, lump } from "../../world/shapes"
import { TREE } from "./plan"

/** Le cerisier géant : chaque flamme rapportée fait fleurir et allume une partie de sa ramure. */
export class Cherry {
  readonly object = new Group()
  private blossoms: InstancedMesh
  private lamps: InstancedMesh
  private leaves: { at: Vector3; size: number; order: number; tone: Color; turn: number }[] = []
  private hanging: { at: Vector3; order: number; tone: Color }[] = []
  private halo: Sprite
  private shown = -1
  private grown = 0

  constructor(halo: Texture) {
    const random = seeded(2024)
    const wood = new Batch()
    const crown: Vector3[] = []
    // Racines
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * 6.28
      const out = new Vector3(Math.cos(a), 0, Math.sin(a))
      wood.shaded(
        branch(
          [
            out.clone().multiplyScalar(0.8).setY(2.6),
            out.clone().multiplyScalar(2.6).setY(0.8),
            out.clone().multiplyScalar(random.range(4.4, 6.4)).setY(-0.15),
          ],
          0.85,
          0.16,
          8,
          8,
        ),
        "#4a1f3f",
        "#7a3550",
      )
    }
    wood.shaded(
      branch(
        [
          new Vector3(0, -0.3, 0),
          new Vector3(0.7, 4, 0.3),
          new Vector3(-0.4, 8, -0.3),
          new Vector3(0.2, 11, 0),
        ],
        2.3,
        1.25,
        14,
        16,
      ),
      "#4a1f3f",
      "#8a4058",
    )
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 6.28 + 0.2
      const low = k % 2
      const { limbs, tips } = grow(random, {
        start: new Vector3(low ? 0 : -0.2, low ? 7.6 : 10.4, 0),
        direction: new Vector3(Math.cos(a), low ? 0.35 : 0.85, Math.sin(a)),
        length: low ? 7.6 : 6.8,
        radius: 0.85,
        levels: 4,
        split: 2,
        spread: 0.75,
        lift: low ? 0.12 : 0.3,
      })
      for (const l of limbs) wood.shaded(branch(l.points, l.from, l.to, 7, 7), "#5a2848", "#9a5068")
      crown.push(...tips, ...limbs.filter((l) => l.level >= 2).map((l) => l.points[2]))
    }
    this.object.add(new Mesh(wood.geometry(), painted()))

    // Floraison du tronc vers le bout des branches
    const heart = new Vector3(0, 11, 0)
    const far = Math.max(...crown.map((p) => p.distanceTo(heart)))
    for (const p of crown)
      for (let k = 0; k < 6; k++) {
        const at = p
          .clone()
          .add(
            new Vector3(random.range(-1.9, 1.9), random.range(-0.7, 1.2), random.range(-1.9, 1.9)),
          )
        const high = Math.min(Math.max((at.y - 7) / (TREE.height - 7), 0), 1)
        const tone = new Color("#e8487e").lerp(
          new Color("#ffe0e4"),
          high ** 1.4 * 0.7 + random.range(0, 0.3),
        )
        this.leaves.push({
          at,
          size: random.range(0.75, 1.65),
          order: Math.min(at.distanceTo(heart) / far, 1) * 0.86 + random.range(0, 0.14),
          tone,
          turn: random.range(0, 6),
        })
      }
    this.blossoms = new InstancedMesh(
      lump(1, 2, 0.5, 4, 0.72),
      painted({ vertexColors: false, grain: 0.6, emissive: "#8a2050", emissiveIntensity: 0.45 }),
      this.leaves.length,
    )
    this.blossoms.frustumCulled = false
    // Toute la ramure frémit, un peu plus vers le haut.
    this.blossoms.geometry.setAttribute(
      "sway",
      new InstancedBufferAttribute(
        new Float32Array(this.leaves.map((l) => 0.05 + Math.max(l.at.y - 8, 0) * 0.012)),
        1,
      ),
    )
    this.object.add(this.blossoms)

    for (let k = 0; k < 110; k++) {
      const p = crown[(k * 7) % crown.length]
      const at = p
        .clone()
        .add(new Vector3(random.range(-1, 1), -random.range(1.6, 4.6), random.range(-1, 1)))
      if (at.y < 3.5) at.y = random.range(3.5, 6)
      this.hanging.push({
        at,
        order: (k + 0.5) / 110,
        tone: new Color(random.pick([AMBER, "#ff7a3a", CREAM, PINK, CYAN])),
      })
    }
    const lamp = new Batch().ball(0.34, "#ffffff", [0, 0, 0], 1, 1.25)
    lamp
      .tube(0.2, 0.2, 0.09, "#2a1030", [0, 0.42, 0])
      .tube(0.2, 0.2, 0.09, "#2a1030", [0, -0.42, 0])
      .tube(0.015, 0.015, 1.7, "#2a1030", [0, 1.25, 0], undefined, 1, 4)
    this.lamps = new InstancedMesh(
      lamp.geometry(),
      new MeshBasicMaterial({ vertexColors: true }),
      this.hanging.length,
    )
    this.lamps.frustumCulled = false
    this.object.add(this.lamps)
    this.halo = new Sprite(
      new SpriteMaterial({
        map: halo,
        color: "#ff5a7a",
        blending: 2,
        depthWrite: false,
        opacity: 0.3,
      }),
    )
    this.halo.position.set(0, 13, 0)
    this.object.add(this.halo)
  }

  update(time: number, dt: number, found: number) {
    this.grown += Math.sign(found - this.grown) * Math.min(Math.abs(found - this.grown), dt * 0.7)
    const level = this.grown / 12
    this.halo.scale.setScalar(4 + level * 34)
    const o = new Object3D()
    const tone = new Color()
    this.hanging.forEach((l, i) => {
      const lit = level >= l.order
      o.position.copy(l.at)
      o.position.x += Math.sin(time * 0.9 + i) * 0.14
      o.rotation.z = Math.sin(time * 0.9 + i) * 0.08
      o.updateMatrix()
      this.lamps.setMatrixAt(i, o.matrix)
      this.lamps.setColorAt(
        i,
        tone.copy(l.tone).multiplyScalar(lit ? 1.7 + Math.sin(time * 2 + i) * 0.2 : 0.22),
      )
    })
    this.lamps.instanceMatrix.needsUpdate = true
    if (this.lamps.instanceColor) this.lamps.instanceColor.needsUpdate = true
    // Les fleurs ne changent que pendant une éclosion.
    if (this.grown === this.shown) return
    this.shown = this.grown
    const bud = new Color("#6a2a58")
    this.leaves.forEach((l, i) => {
      const open = Math.min(Math.max((level - l.order) * 9 + 1, 0), 1) * (level > 0 ? 1 : 0)
      o.position.copy(l.at)
      o.rotation.set(0, l.turn, 0)
      o.scale.setScalar(l.size * (0.34 + open * 0.76))
      o.updateMatrix()
      this.blossoms.setMatrixAt(i, o.matrix)
      this.blossoms.setColorAt(i, tone.copy(bud).lerp(l.tone, open))
    })
    this.blossoms.instanceMatrix.needsUpdate = true
    if (this.blossoms.instanceColor) this.blossoms.instanceColor.needsUpdate = true
  }
}
