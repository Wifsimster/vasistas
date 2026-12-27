import { Color, ConeGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D } from "three"
import { Batch } from "../../world/build"
import { painted } from "../../world/paint"
import { AMBER, CREAM, CYAN, INK, MAGENTA, PINK, SNOW, TEAL } from "../../world/palette"
import { seeded } from "../../world/random"
import { TRAIN } from "./plan"

const lit = () => painted({ grain: 0.5 })
const bright = () => new MeshBasicMaterial({ vertexColors: true })

function car(color: string) {
  const body = new Batch()
  body.box([1.9, 0.6, 4.2], color, [0, 0.65, 0])
  body.box([1.7, 0.6, 2.2], INK, [0, 1.2, 0.1])
  body.box([1.72, 0.12, 2.1], SNOW, [0, 1.55, 0.1])
  body.box([1.94, 0.12, 4.24], CREAM, [0, 0.6, 0])
  for (const x of [-0.9, 0.9])
    for (const z of [-1.3, 1.3])
      body.tube(0.36, 0.36, 0.24, "#120a20", [x, 0.36, z], [0, 0, Math.PI / 2], 1, 12)
  const lights = new Batch()
  for (const x of [-0.65, 0.65]) {
    lights.box([0.4, 0.2, 0.06], CREAM, [x, 0.72, -2.13], undefined, 2.4)
    lights.box([0.4, 0.16, 0.06], "#ff2a4a", [x, 0.72, 2.13], undefined, 2.4)
  }
  lights.box([0.5, 0.2, 0.25], AMBER, [0, 1.72, 0.1], undefined, 1.6)
  const group = new Group()
  group.add(new Mesh(body.geometry(), lit()), new Mesh(lights.geometry(), bright()))
  return group
}

function trainCars() {
  const body = new Batch()
  const lights = new Batch()
  for (let i = 0; i < 5; i++) {
    const x = i * 13
    body.box([12.4, 2.7, 2.8], "#e8a0b8", [x, 1.9, 0])
    body.box([12.45, 0.4, 2.85], MAGENTA, [x, 1, 0])
    body.box([12.2, 0.2, 2.6], SNOW, [x, 3.3, 0])
    for (const s of [-1, 1])
      for (let k = 0; k < 6; k++)
        lights.box(
          [1.5, 1, 0.05],
          k % 3 === 1 ? AMBER : CREAM,
          [x - 4.9 + k * 1.96, 2.15, s * 1.42],
          undefined,
          1.25,
        )
  }
  const group = new Group()
  group.add(new Mesh(body.geometry(), lit()), new Mesh(lights.geometry(), bright()))
  return group
}

/** Passants sous leur parapluie. */
function person() {
  const b = new Batch()
  b.tube(0.2, 0.34, 0.95, "#ffffff", [0, 0.95, 0], undefined, 1, 8)
  for (const x of [-0.12, 0.12]) b.box([0.15, 0.5, 0.18], INK, [x, 0.25, 0])
  b.ball(0.2, "#ffcfa8", [0, 1.6, 0])
  b.ball(0.22, "#3a1f3a", [0, 1.67, 0.05])
  b.tube(0.24, 0.24, 0.13, "#ff5a5a", [0, 1.42, 0], undefined, 1, 8)
  b.tube(0.02, 0.02, 1.2, INK, [0.25, 1.8, 0], undefined, 1, 5)
  b.add(new ConeGeometry(0.85, 0.42, 8), "#ffffff", [0.15, 2.45, 0])
  return b.geometry()
}

type Walker = { along: number; across: number; crossed: boolean; speed: number; phase: number }

/** Ce qui bouge dans la rue : voitures, train, passants. */
export class Life {
  readonly object = new Group()
  private cars = [
    { mesh: car("#f4f0ff"), lane: 7.8, offset: 0, speed: 8, crossed: false },
    { mesh: car(PINK), lane: 7.8, offset: 85, speed: 8, crossed: false },
    { mesh: car(TEAL), lane: -7.8, offset: 40, speed: -7, crossed: false },
    { mesh: car(AMBER), lane: 7.8, offset: 120, speed: 7, crossed: true },
    { mesh: car("#8a6aff"), lane: -7.8, offset: 60, speed: -8, crossed: true },
  ]
  private train = trainCars()
  private people: InstancedMesh
  private walkers: Walker[] = []
  private dummy = new Object3D()

  constructor() {
    const random = seeded(99)
    this.object.add(this.train, ...this.cars.map((c) => c.mesh))
    const count = 56
    this.people = new InstancedMesh(person(), lit(), count)
    this.people.frustumCulled = false
    for (let i = 0; i < count; i++) {
      this.walkers.push({
        along: random.range(-75, 75),
        across: random.pick([-1, 1]) * random.range(11.4, 12.6),
        crossed: random.chance(0.4),
        speed: random.pick([-1, 1]) * random.range(0.5, 1.2),
        phase: random.range(0, 6),
      })
      this.people.setColorAt(
        i,
        new Color(random.pick([CYAN, PINK, AMBER, "#c9a6ff", "#8affc9", CREAM, "#ff7a6a"])),
      )
    }
    this.object.add(this.people)
  }

  update(time: number) {
    const wrap = (v: number, span: number) =>
      ((((v + span) % (span * 2)) + span * 2) % (span * 2)) - span
    for (const c of this.cars) {
      const along = wrap(c.offset + time * c.speed, 95)
      const forward = c.speed > 0
      if (c.crossed) {
        c.mesh.position.set(along, 0, c.lane)
        c.mesh.rotation.y = forward ? -Math.PI / 2 : Math.PI / 2
      } else {
        c.mesh.position.set(c.lane, 0, -along)
        c.mesh.rotation.y = forward ? 0 : Math.PI
      }
    }
    this.train.position.set(wrap(time * 17, 210), TRAIN.y - 0.1, TRAIN.z)
    this.walkers.forEach((w, i) => {
      const along = wrap(w.along + time * w.speed, 78)
      const bob = Math.abs(Math.sin(time * 5 * Math.abs(w.speed) + w.phase)) * 0.07
      // Sur le trottoir, on s'arrête avant le croisement : on le traverse par les passages.
      this.dummy.position.set(w.crossed ? along : w.across, bob, w.crossed ? w.across : along)
      this.dummy.rotation.y = w.crossed
        ? w.speed > 0
          ? Math.PI / 2
          : -Math.PI / 2
        : w.speed > 0
          ? 0
          : Math.PI
      this.dummy.updateMatrix()
      this.people.setMatrixAt(i, this.dummy.matrix)
    })
    this.people.instanceMatrix.needsUpdate = true
  }
}
