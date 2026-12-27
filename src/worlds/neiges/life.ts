import { Group, Mesh, MeshBasicMaterial, type Object3D } from "three"
import { dog, drone, person, reindeer, sleigh } from "../../world/actors"
import { Batch } from "../../world/build"
import { Crowd, glowing } from "../../world/motion"
import { painted } from "../../world/paint"
import { AMBER, CREAM, CYAN, INK, MAGENTA, PINK, SNOW, TEAL } from "../../world/palette"
import { seeded } from "../../world/random"
import { TRAIN } from "./plan"

const lit = () => painted({ grain: 0.5 })
const bright = () => new MeshBasicMaterial({ vertexColors: true })

function car(color: string, speed: number) {
  const body = new Batch({ joints: true })
  body.box([1.9, 0.6, 4.2], color, [0, 0.65, 0])
  body.box([1.7, 0.6, 2.2], INK, [0, 1.2, 0.1])
  body.box([1.72, 0.12, 2.1], SNOW, [0, 1.55, 0.1])
  body.box([1.94, 0.12, 4.24], CREAM, [0, 0.6, 0])
  for (const x of [-0.9, 0.9])
    for (const z of [-1.3, 1.3]) {
      // Roues à rayons, qui tournent à la vitesse de la voiture
      body.joint([x, 0.36, z], [0, 0, 0, -Math.abs(speed) / 0.36])
      body.tube(0.36, 0.36, 0.24, "#120a20", [x, 0.36, z], [0, 0, Math.PI / 2], 1, 12)
      for (const a of [0, 1.05, 2.1]) body.box([0.27, 0.5, 0.08], CREAM, [x, 0.36, z], [a, 0, 0])
      body.joint()
    }
  const lights = new Batch()
  for (const x of [-0.65, 0.65]) {
    lights.box([0.4, 0.2, 0.06], CREAM, [x, 0.72, -2.13], undefined, 2.4)
    lights.box([0.4, 0.16, 0.06], "#ff2a4a", [x, 0.72, 2.13], undefined, 2.4)
  }
  lights.box([0.5, 0.2, 0.25], AMBER, [0, 1.72, 0.1], undefined, 1.6)
  const group = new Group()
  group.add(
    new Mesh(body.geometry(), painted({ grain: 0.5, joints: true })),
    new Mesh(lights.geometry(), bright()),
  )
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

/** Ramène `v` entre -span et span, en boucle. */
const wrap = (v: number, span: number) =>
  ((((v + span) % (span * 2)) + span * 2) % (span * 2)) - span

type Walker = { along: number; across: number; crossed: boolean; speed: number; phase: number }

/** Ce qui bouge dans la rue : voitures, train, passants. */
export class Life {
  readonly object = new Group()
  private cars = [
    { mesh: car("#f4f0ff", 8), lane: 7.8, offset: 0, speed: 8, crossed: false },
    { mesh: car(PINK, 8), lane: 7.8, offset: 85, speed: 8, crossed: false },
    { mesh: car(TEAL, -7), lane: -7.8, offset: 40, speed: -7, crossed: false },
    { mesh: car(AMBER, 7), lane: 7.8, offset: 120, speed: 7, crossed: true },
    { mesh: car("#8a6aff", -8), lane: -7.8, offset: 60, speed: -8, crossed: true },
  ]
  private train = trainCars()
  private walkers: Walker[] = []
  private crowds: Crowd[]

  constructor() {
    const random = seeded(99)
    this.object.add(this.train, ...this.cars.map((c) => c.mesh))
    const count = 56
    for (let i = 0; i < count; i++) {
      this.walkers.push({
        along: random.range(-75, 75),
        across: random.pick([-1, 1]) * random.range(11.4, 12.6),
        crossed: random.chance(0.4),
        speed: random.pick([-1, 1]) * random.range(0.5, 1.2),
        phase: random.range(0, 6),
      })
    }
    const walk = (w: Walker, time: number, o: Object3D) => {
      const along = wrap(w.along + time * w.speed, 78)
      const bob = Math.abs(Math.sin(time * 6 + w.phase)) * 0.04
      // Sur le trottoir, on s'arrête avant le croisement : on le traverse par les passages.
      o.position.set(w.crossed ? along : w.across, bob, w.crossed ? w.across : along)
      o.rotation.y = w.crossed
        ? w.speed > 0
          ? Math.PI / 2
          : -Math.PI / 2
        : w.speed > 0
          ? 0
          : Math.PI
    }
    const matte = painted({ both: true, grain: 0.5, joints: true })
    const fly = (i: number, time: number, o: Object3D) => {
      // Livreurs : chacun sa rue, sa hauteur, et un léger tangage
      const way = i % 2 ? 1 : -1
      const along = wrap(i * 27 + time * (4 + (i % 3)) * way, 82)
      const lane = way * (3.4 + (i % 4) * 0.9)
      const y = 8.5 + ((i * 5) % 11) + Math.sin(time * 1.3 + i) * 0.4
      if (i % 4 < 2) o.position.set(lane, y, along)
      else o.position.set(along, y, lane)
      o.rotation.set(way * (i % 4 < 2 ? 0.14 : 0), 0, i % 4 < 2 ? 0 : -way * 0.14)
    }
    const gift = drone()
    // L'attelage décrit un grand cercle au-dessus des toits.
    const team = (back: number, side: number, time: number, o: Object3D) => {
      const a = time * 0.14 - back / 44
      const r = 44 + side
      o.position.set(
        Math.sin(a) * r,
        38 + Math.sin(a * 3) * 3 + Math.sin(time * 2 - back) * 0.18,
        Math.cos(a) * r,
      )
    }
    this.crowds = [
      new Crowd(
        person("umbrella"),
        matte,
        count,
        (i, time, o) => {
          walk(this.walkers[i], time, o)
        },
        { tones: [CYAN, PINK, AMBER, "#c9a6ff", "#8affc9", CREAM, "#ff7a6a"] },
      ),
      // Quelques passants promènent leur chien.
      new Crowd(
        dog(),
        matte,
        14,
        (i, time, o) => {
          const w = this.walkers[i * 4]
          walk({ ...w, along: w.along + Math.sign(w.speed) * 1.5, across: w.across + 0.7 }, time, o)
        },
        { tones: ["#ffc890", "#fff0e0", "#b87a68", "#d8c0ff"] },
      ),
      new Crowd(gift.body, matte, 14, fly, { tones: [PINK, CYAN, AMBER, "#8a6aff", "#ff6a5a"] }),
      new Crowd(gift.glow, glowing({ joints: true }), 14, fly),
      new Crowd(
        reindeer(),
        matte,
        6,
        (i, time, o) => team(-3.6 - Math.floor(i / 2) * 2.7, i % 2 ? 0.8 : -0.8, time, o),
        { heading: true },
      ),
      new Crowd(
        sleigh(),
        painted({ both: true, grain: 0.5 }),
        1,
        (_, time, o) => team(0, 0, time, o),
        {
          heading: true,
        },
      ),
    ]
    for (const c of this.crowds) this.object.add(c.object)
  }

  update(time: number) {
    for (const c of this.cars) {
      const along = wrap(c.offset + time * c.speed, 95)
      const forward = c.speed > 0
      const bounce = Math.abs(Math.sin(time * 9 + c.offset)) * 0.035
      if (c.crossed) {
        c.mesh.position.set(along, bounce, c.lane)
        c.mesh.rotation.y = forward ? -Math.PI / 2 : Math.PI / 2
      } else {
        c.mesh.position.set(c.lane, bounce, -along)
        c.mesh.rotation.y = forward ? 0 : Math.PI
      }
    }
    this.train.position.set(wrap(time * 17, 210), TRAIN.y - 0.1, TRAIN.z)
    for (const c of this.crowds) c.update(time)
  }
}
