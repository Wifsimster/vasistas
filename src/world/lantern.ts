import {
  AdditiveBlending,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PointLight,
  Sprite,
  SpriteMaterial,
  type Texture,
} from "three"
import { Batch } from "./build"
import { AMBER, CREAM, CYAN, INK, SNOW } from "./palette"
import type { Hero, Stride } from "./world"

/** Héros du carrefour : une lanterne de papier volante, avec un bonnet et deux ailes. */
export class Lantern implements Hero {
  readonly object = new Group()
  private body = new Group()
  private wings: Mesh[] = []
  private scarf: Mesh
  private halo: Sprite

  constructor(halo: Texture) {
    const paper = new Batch()
    paper.ball(0.62, "#ff8a3a", [0, 0, 0], 1.25, 0.86)
    for (const y of [-0.3, -0.1, 0.1, 0.3]) {
      const r = Math.sqrt(1 - (y / 0.54) ** 2) * 0.62 + 0.015
      paper.tube(r, r, 0.03, "#c23a2a", [0, y, 0], undefined, 1, 18)
    }
    // Regard à l'arrière aussi : on suit la lanterne de dos.
    for (const z of [-1, 1])
      for (const x of [-0.2, 0.2]) paper.ball(0.085, CREAM, [x, 0.06, z * 0.6], 2.6, 1.5)
    this.body.add(new Mesh(paper.geometry(), new MeshBasicMaterial({ vertexColors: true })))

    const solid = new Batch()
    solid.tube(0.3, 0.36, 0.14, INK, [0, 0.56, 0], undefined, 1, 14)
    solid.tube(0.36, 0.3, 0.14, INK, [0, -0.56, 0], undefined, 1, 14)
    solid.tube(0.36, 0.38, 0.14, SNOW, [0, 0.68, 0], undefined, 1, 14)
    solid.tube(0.05, 0.33, 0.6, "#e0324e", [0.05, 1.02, 0], [0, 0, -0.18], 1, 14)
    solid.ball(0.12, SNOW, [0.13, 1.35, 0])
    solid.tube(0.02, 0.02, 0.4, AMBER, [0, -0.8, 0], undefined, 1, 5)
    solid.tube(0.03, 0.09, 0.24, "#e0324e", [0, -1.05, 0], undefined, 1, 8)
    this.body.add(new Mesh(solid.geometry(), new MeshLambertMaterial({ vertexColors: true })))

    for (const s of [-1, 1]) {
      const wing = new Mesh(
        new Batch()
          .box([0.85, 0.035, 0.42], CYAN, [s * 0.52, 0, 0], [0, s * 0.25, 0], 1.3)
          .geometry(),
        new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75 }),
      )
      wing.position.set(s * 0.52, 0.25, 0.05)
      this.wings.push(wing)
      this.body.add(wing)
    }
    this.scarf = new Mesh(
      new Batch().box([0.24, 0.05, 0.9], "#e0324e", [0, 0, 0.45]).geometry(),
      new MeshLambertMaterial({ vertexColors: true }),
    )
    this.scarf.position.set(0.12, -0.42, 0.45)
    this.body.add(this.scarf)

    this.halo = new Sprite(
      new SpriteMaterial({
        map: halo,
        color: "#ff8a3a",
        opacity: 0.35,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    )
    const light = new PointLight("#ffa050", 60, 16, 1.8)
    this.object.add(this.body, this.halo, light)
  }

  update({ time, position, yaw, side, forward, boost }: Stride) {
    this.object.position.copy(position)
    this.object.rotation.y = yaw
    this.body.position.y = Math.sin(time * 2.2) * 0.09
    this.body.rotation.z += (-side * 0.4 - this.body.rotation.z) * 0.12
    this.body.rotation.x += (-forward * 0.38 - this.body.rotation.x) * 0.12
    for (const [i, wing] of this.wings.entries())
      wing.rotation.z = (i ? 1 : -1) * (0.15 + Math.sin(time * (16 + boost * 14)) * 0.45)
    this.scarf.rotation.x =
      0.5 - Math.min(Math.abs(forward) + Math.abs(side), 1) * 0.45 + Math.sin(time * 6) * 0.1
    this.halo.scale.setScalar(4.4 + Math.sin(time * 3) * 0.2 + boost * 1.4)
  }
}
