import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  type Texture,
  Vector3,
} from "three"
import type { Spot } from "../world/space"
import type { World } from "../world/world"
import { pickSpots } from "./rules"

const REACH = 2.5
const TRAIL = 18

/** Les objets à retrouver, et la traînée qui montre le plus proche. */
export class Treasures {
  readonly object = new Group()
  readonly found = new Set<number>()
  private active: number[] = []
  private items: { spot: Spot; group: Group; star: Mesh; beam: Mesh }[]
  private trail: InstancedMesh
  private guide = { from: new Vector3(), to: new Vector3(), age: Infinity }

  constructor({ space, treasure: { shape, color } }: World, halo: Texture, count: number) {
    const gold = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(1.7) })
    const beamShape = new CylinderGeometry(0.35, 0.35, 60, 12, 1, true).translate(0, 30, 0)
    this.items = space.spots.map((spot) => {
      const group = new Group()
      group.position.set(spot.x, spot.y, spot.z)
      const star = new Mesh(shape, gold)
      const glow = new Sprite(
        new SpriteMaterial({
          map: halo,
          color,
          opacity: 0.6,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      )
      glow.scale.setScalar(4.5)
      const beam = new Mesh(
        beamShape,
        new MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      )
      group.add(star, glow, beam)
      this.object.add(group)
      return { spot, group, star, beam }
    })
    this.trail = new InstancedMesh(new SphereGeometry(0.13, 8, 6), gold, TRAIL)
    this.trail.frustumCulled = false
    this.object.add(this.trail)
    this.reset(count)
  }

  get total() {
    return this.active.length
  }

  /** Nouvelle partie avec `count` objets. */
  reset(count: number) {
    this.found.clear()
    this.active = pickSpots(count, this.items.length)
    this.items.forEach((item, i) => {
      item.group.visible = this.active.includes(i)
    })
    this.guide.age = Infinity
  }

  nearest(from: Vector3) {
    let best: { index: number; distance: number; spot: Spot } | undefined
    this.items.forEach(({ spot, group }, index) => {
      const distance = group.position.distanceTo(from)
      if (group.visible && (!best || distance < best.distance)) best = { index, distance, spot }
    })
    return best
  }

  /** Montre l'objet le plus proche : traînée depuis la lanterne et colonne de lumière. */
  point(from: Vector3) {
    const target = this.nearest(from)
    if (target) {
      this.guide.from.copy(from)
      this.guide.to.set(target.spot.x, target.spot.y, target.spot.z)
      this.guide.age = 0
    }
    return target
  }

  /** Renvoie le numéro de l'objet attrapé, s'il y en a une. */
  update(time: number, dt: number, player: Vector3) {
    let caught: number | undefined
    this.guide.age += dt
    const shine = Math.max(0, 1 - this.guide.age / 5)
    this.items.forEach((item, i) => {
      if (!item.group.visible) return
      item.star.rotation.y = time * 1.6 + i
      item.star.position.y = Math.sin(time * 1.8 + i) * 0.22
      ;(item.beam.material as MeshBasicMaterial).opacity = item.group.position.equals(this.guide.to)
        ? shine * 0.5
        : 0
      if (item.group.position.distanceTo(player) < REACH) {
        this.found.add(i)
        item.group.visible = false
        caught = i
      }
    })
    const matrix = new Matrix4()
    const way = this.guide.to.clone().sub(this.guide.from)
    const length = Math.min(way.length(), 20)
    way.normalize()
    const at = new Vector3()
    for (let i = 0; i < TRAIL; i++) {
      const travel = this.guide.age * 14 - i * 0.55
      const size = travel > 0 && travel < length && this.guide.age < 5 ? 1 - i / TRAIL : 0
      at.copy(this.guide.from).addScaledVector(way, travel)
      this.trail.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(at))
    }
    this.trail.instanceMatrix.needsUpdate = true
    return caught
  }
}
