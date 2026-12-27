import {
  AdditiveBlending,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  PointLight,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  type Texture,
  Vector3,
} from "three"
import { Batch } from "./build"
import { fin, hull } from "./creatures"
import { glowing } from "./motion"
import { painted } from "./paint"
import { AMBER, CREAM, CYAN, INK, PINK } from "./palette"
import { branch, lump } from "./shapes"
import type { Hero, Stride } from "./world"

const ease = (dt: number, speed: number) => 1 - Math.exp(-dt * speed)

function aura(halo: Texture, color: string, size: number) {
  const sprite = new Sprite(
    new SpriteMaterial({
      map: halo,
      color,
      opacity: 0.16,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  )
  sprite.scale.setScalar(size)
  return sprite
}

/** Fait face au mouvement : cap, piqué et roulis lissés. */
class Bearing {
  heading = 0
  private pitch = 0
  private roll = 0

  apply(o: Group, { dt, yaw, side, forward, lift, position }: Stride, tilt = 0.6) {
    const speed = Math.hypot(side, forward)
    const wanted = speed > 0.12 ? Math.atan2(-side, forward) : 0
    const gap = Math.atan2(Math.sin(wanted - this.heading), Math.cos(wanted - this.heading))
    this.heading += gap * ease(dt, 7)
    this.pitch += (Math.atan2(lift, Math.max(speed, 0.5)) * tilt - this.pitch) * ease(dt, 7)
    this.roll += (Math.max(Math.min(gap, 1), -1) * 0.7 - this.roll) * ease(dt, 6)
    o.position.copy(position)
    o.rotation.set(this.pitch, yaw + this.heading, this.roll, "YXZ")
    return Math.hypot(speed, lift)
  }
}

/** Héros des abysses : un poisson voile, dont le corps et les voiles ondulent. */
export class Fish implements Hero {
  readonly object = new Group()
  private clock = { value: 0 }
  private bearing = new Bearing()
  private speed = 0

  constructor(halo: Texture) {
    const solid = new Batch({ joints: true })
    const glow = new Batch({ joints: true })
    const body = hull(
      (t) => {
        const bulk =
          t < 0.36
            ? Math.sin((t / 0.36) * Math.PI * 0.5) ** 0.62
            : Math.cos(((t - 0.36) / 0.64) * Math.PI * 0.5) ** 0.85
        return { x: -0.95 + t * 1.75, y: 0, w: 0.03 + bulk * 0.36, h: 0.05 + bulk * 0.56 }
      },
      34,
      22,
    ).rotateY(-Math.PI / 2)
    solid.tinted(body, ({ y, z }) => {
      // Deux bandes nacrées, bordées d'encre
      for (const [at, wide] of [
        [-0.38, 0.1],
        [0.2, 0.09],
      ]) {
        const d = Math.abs(z - at + Math.abs(y) * 0.12)
        if (d < wide) return "#fff2e0"
        if (d < wide + 0.045) return "#4a1838"
      }
      return y > 0.2 ? "#ff5a3a" : y > -0.18 ? "#ff8a34" : "#ffc060"
    })
    for (const s of [-1, 1]) {
      glow.ball(0.15, CREAM, [s * 0.25, 0.12, -0.66], 1.1)
      solid.ball(0.095, INK, [s * 0.33, 0.13, -0.72])
      glow.ball(0.032, "#ffffff", [s * 0.4, 0.18, -0.76], 2)
      // Nageoires pectorales : elles rament
      solid.joint([s * 0.3, -0.12, -0.25], [2, 0.55, s > 0 ? 0 : Math.PI, 7])
      solid.tinted(
        fin((t) => [
          s * (0.28 + t * 0.62),
          -0.12 - t * 0.22,
          -0.32 + t * 0.32,
          s * (0.28 + t * 0.4),
          -0.18 - t * 0.42,
          0.02 + t * 0.52,
        ]),
        (p) => (Math.abs(p.x) > 0.6 ? "#ff9ad0" : "#ff7a4a"),
      )
      solid.joint()
      // Perles de lumière le long du flanc
      for (let k = 0; k < 5; k++)
        glow.ball(0.034, CYAN, [s * (0.35 - Math.abs(k - 1.5) * 0.035), 0.02, -0.2 + k * 0.17], 2.6)
    }
    const veil = (p: Vector3) => {
      const t = Math.min(Math.max((p.z - 0.7) / 1.7, 0), 1)
      return t < 0.25 ? "#ff6a3a" : t < 0.55 ? "#ff5a8a" : t < 0.82 ? "#d86ae0" : "#8ad8ff"
    }
    // Queue : quatre voiles, deux vers le haut et deux vers le bas
    for (const s of [-1, 1])
      for (const v of [-1, 1])
        solid.tinted(
          fin(
            (t) => [
              s * t * 0.2,
              v * (0.05 + t * 0.98),
              0.7 + t * 1.55,
              s * t * 0.07,
              v * t * 0.2,
              0.72 + t * 1.05 + Math.sin(t * Math.PI) * 0.25,
            ],
            14,
          ),
          veil,
        )
    // Voile dorsale et nageoires du ventre
    solid.tinted(
      fin(
        (t) => [
          0,
          0.5 - t * 0.22,
          -0.42 + t * 0.95,
          0,
          0.56 + Math.sin(t * Math.PI * 0.86) * 0.62,
          -0.3 + t * 1.45,
        ],
        14,
      ),
      (p) => (p.y > 0.86 ? "#8ad8ff" : p.y > 0.66 ? "#ff5a8a" : "#ff6a3a"),
    )
    for (const s of [-1, 1])
      solid.tinted(
        fin((t) => [
          s * (0.1 + t * 0.14),
          -0.46 - t * 0.44,
          -0.1 + t * 0.5,
          s * 0.08,
          -0.46 + t * 0.1,
          0.2 + t * 0.66,
        ]),
        (p) => (p.y < -0.7 ? "#d86ae0" : "#ff7a4a"),
      )
    const swim = { size: 0.2, waves: 2.1, speed: 6.5, from: -0.3 }
    this.object.add(
      new Mesh(
        solid.geometry(),
        painted({ both: true, grain: 0.5, clock: this.clock, swim, joints: true }),
      ),
      new Mesh(glow.geometry(), glowing({ clock: this.clock, swim, joints: true })),
      aura(halo, "#ff8a5a", 3.6),
      new PointLight("#ffb080", 55, 17, 1.8),
    )
  }

  update(stride: Stride) {
    const speed = this.bearing.apply(this.object, stride, 0.8)
    this.speed += (speed - this.speed) * ease(stride.dt, 4)
    this.clock.value += stride.dt * (0.55 + this.speed * 1.5)
    this.object.position.y += Math.sin(stride.time * 1.7) * 0.08
  }
}

const LINKS = 19

/** Héros de l'archipel : un petit dragon, dont le corps suit le chemin de la tête. */
export class Dragon implements Hero {
  readonly object = new Group()
  private head = new Group()
  private links: Mesh[] = []
  private spine = Array.from({ length: LINKS }, () => new Vector3())
  private clock = { value: 0 }
  private bearing = new Bearing()
  private placed = false

  constructor(halo: Texture) {
    const matte = painted({ both: true, grain: 0.5, clock: this.clock, joints: true })
    const bright = glowing({ clock: this.clock, joints: true })
    const face = new Batch({ joints: true })
    const glow = new Batch({ joints: true })
    const jade = (p: Vector3) => (p.y > 0.1 ? "#1fa08a" : p.y > -0.14 ? "#46cfa4" : "#ffe6a8")
    face.tinted(lump(0.46, 3, 0.05, 2, 0.86), jade)
    face.tinted(lump(0.32, 3, 0.05, 5, 0.68).scale(1, 1, 1.45).translate(0, -0.08, -0.48), jade)
    // Mâchoire qui s'entrouvre
    face.joint([0, -0.2, -0.15], [0, 0.12, 0, 2.2])
    face.tinted(
      lump(0.24, 2, 0.05, 7, 0.4).scale(1, 1, 1.6).translate(0, -0.33, -0.42),
      () => "#ffe6a8",
    )
    face.joint()
    for (const s of [-1, 1]) {
      glow.ball(0.13, "#fff0b0", [s * 0.27, 0.2, -0.32], 1.7)
      face.ball(0.06, INK, [s * 0.32, 0.22, -0.42])
      face.ball(0.06, "#1a7a70", [s * 0.13, 0.03, -0.92])
      // Bois de cerf
      const horn = (points: [number, number, number][], w: number) =>
        face.shaded(
          branch(
            points.map(([x, y, z]) => new Vector3(s * x, y, z)),
            w,
            0.02,
            6,
            8,
          ),
          "#d8903a",
          "#fff0b8",
        )
      horn(
        [
          [0.17, 0.3, 0.05],
          [0.3, 0.68, 0.22],
          [0.34, 0.98, 0.55],
        ],
        0.075,
      )
      horn(
        [
          [0.27, 0.6, 0.18],
          [0.48, 0.76, 0.16],
          [0.55, 0.98, 0.2],
        ],
        0.05,
      )
      // Longues moustaches et oreilles
      face.joint([s * 0.2, -0.05, -0.8], [1, 0.28, s, 1.8])
      face.shaded(
        branch(
          [
            new Vector3(s * 0.2, -0.05, -0.8),
            new Vector3(s * 0.72, 0.1, -0.65),
            new Vector3(s * 1, -0.05, 0),
            new Vector3(s * 1.25, 0.16, 0.65),
          ],
          0.04,
          0.012,
          5,
          14,
        ),
        AMBER,
        "#fff0b8",
      )
      face.joint([s * 0.36, 0.16, 0.1], [2, 0.25, s, 2.6])
      face.add(new ConeGeometry(0.13, 0.5, 6), "#46cfa4", [s * 0.56, 0.28, 0.2], [0.5, 0, -s * 1.1])
      face.joint()
    }
    // Crinière : des flammèches qui battent
    for (let k = 0; k < 17; k++) {
      const a = -2.2 + (k / 16) * 4.4
      const x = Math.sin(a) * 0.38
      const y = Math.cos(a) * 0.36
      face.joint([x, y, 0.2], [k % 2 ? 0 : 1, 0.2, k * 1.3, 3.4])
      face.add(
        new ConeGeometry(0.11, 0.85, 5).translate(0, 0.38, 0).rotateX(1.15),
        k % 3 ? "#ff8a3a" : "#ffd060",
        [x, y, 0.15],
        [0, 0, -a * 0.55],
      )
    }
    this.head.add(new Mesh(face.geometry(), matte), new Mesh(glow.geometry(), bright))
    this.head.add(aura(halo, "#ffc060", 3.8), new PointLight("#ffc070", 55, 16, 1.8))
    this.object.add(this.head)

    for (let i = 0; i < LINKS; i++) {
      const t = i / (LINKS - 1)
      const r = 0.37 * (1 - t ** 1.7 * 0.8)
      const link = new Batch({ joints: true })
      link.tinted(new SphereGeometry(r, 14, 10).scale(1, 0.96, 1.25), (p) =>
        p.y > r * 0.35 ? "#1fa08a" : p.y > -r * 0.45 ? "#46cfa4" : "#ffe6a8",
      )
      link.add(
        new ConeGeometry(0.1, 0.42, 5),
        i % 2 ? "#ff8a3a" : "#ffd060",
        [0, r + 0.1, 0.05],
        [0.7, 0, 0],
      )
      if (i === 3 || i === 10)
        for (const s of [-1, 1]) {
          link.joint([s * r * 0.8, -0.1, 0], [0, 0.5, s + i, 4])
          link.shaded(
            branch(
              [
                new Vector3(s * r * 0.8, -0.1, 0),
                new Vector3(s * (r + 0.2), -0.36, 0.12),
                new Vector3(s * (r + 0.14), -0.6, -0.08),
              ],
              0.1,
              0.06,
              6,
              6,
            ),
            "#ffd060",
            "#1fa08a",
          )
          for (const u of [-0.08, 0, 0.08])
            link.add(
              new ConeGeometry(0.03, 0.17, 4),
              CREAM,
              [s * (r + 0.14) + u, -0.66, -0.14],
              [2.2, 0, 0],
            )
          link.joint()
        }
      if (i === LINKS - 1)
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * 6.28
          link.joint([0, 0, 0.1], [k % 2, 0.25, k, 3.6])
          link.add(
            new ConeGeometry(0.1, 0.95, 5).translate(0, 0.46, 0).rotateX(1.35),
            k % 2 ? "#ff8a3a" : "#ffd060",
            [0, 0, 0.1],
            [0, 0, a],
          )
        }
      const mesh = new Mesh(link.geometry(), matte)
      this.links.push(mesh)
      this.object.add(mesh)
    }
  }

  update(stride: Stride) {
    const { position, dt, time, yaw } = stride
    const speed = this.bearing.apply(this.head, stride, 0.7)
    this.clock.value += dt * (0.8 + speed * 0.8)
    // Chaque anneau reste à distance fixe du précédent : le corps repasse où la tête est passée.
    const back = new Vector3(Math.sin(yaw), 0, Math.cos(yaw))
    const jumped = position.distanceTo(this.spine[0]) > 6
    if (!this.placed || jumped)
      this.spine.forEach((p, i) => {
        p.copy(position).addScaledVector(back, (i + 1) * 0.36)
      })
    this.placed = true
    let ahead = position
    const way = new Vector3()
    for (const p of this.spine) {
      way.subVectors(p, ahead)
      if (way.lengthSq() < 1e-6) way.copy(back)
      p.copy(ahead).addScaledVector(way.normalize(), 0.36)
      ahead = p
    }
    // Une onde parcourt le corps, même à l'arrêt.
    const shown = this.spine.map((p, i) => {
      // Elle grandit vers la queue : de dos aussi, on voit le dragon serpenter.
      const wave = Math.min(i / 5, 1) * (0.28 + i * 0.045)
      const a = this.clock.value * 2.6 - i * 0.55
      return new Vector3(
        p.x + Math.cos(yaw) * Math.cos(a * 0.8) * wave * 0.9,
        p.y + Math.sin(a) * wave,
        p.z - Math.sin(yaw) * Math.cos(a * 0.8) * wave * 0.9,
      )
    })
    this.links.forEach((mesh, i) => {
      mesh.position.copy(shown[i])
      // L'avant d'un anneau est vers -z ; lookAt oriente +z.
      const before = i ? shown[i - 1] : this.head.position
      mesh.lookAt(shown[i].clone().multiplyScalar(2).sub(before))
    })
    this.head.position.y += Math.sin(time * 1.6) * 0.06
  }
}

/** Héros de la vallée : un bourdon rond, chapeau de paille et ailes bourdonnantes. */
export class Bumblebee implements Hero {
  readonly object = new Group()
  private clock = { value: 0 }
  private bearing = new Bearing()
  private wings: Mesh

  constructor(halo: Texture) {
    const b = new Batch({ joints: true })
    const glow = new Batch({ joints: true })
    // Abdomen rayé, thorax en fourrure, tête
    b.joint([0, 0.02, 0.1], [0, 0.09, 0, 5])
    // On le voit surtout de dos : l'abdomen pend, et ses rayures penchées restent des bandes
    // au lieu de dessiner une cible.
    const stripe = (y: number, z: number) => Math.sin((z * 0.75 - y * 1.25) * 10.5) > -0.1
    b.tinted(
      hull(
        (t) => {
          const bulk = Math.sin(Math.min(t * 0.98 + 0.02, 1) ** 0.8 * Math.PI) ** 0.7
          return {
            x: -0.2 + t * 1.15,
            y: 0.06 - 0.5 * t * t,
            w: 0.02 + bulk * 0.5,
            h: 0.02 + bulk * 0.46,
          }
        },
        48,
        28,
      ).rotateY(-Math.PI / 2),
      ({ y, z }) => (stripe(y, z) ? "#ffbe2a" : "#3a1a34"),
    )
    b.add(new ConeGeometry(0.05, 0.24, 6).rotateX(Math.PI / 2 + 0.5), INK, [0, -0.5, 1])
    // Duvet couché vers l'arrière
    for (let k = 0; k < 110; k++) {
      const t = 0.22 + ((k * 0.618) % 1) * 0.62
      const a = k * 2.4
      const bulk = Math.sin((t * 0.98 + 0.02) ** 0.8 * Math.PI) ** 0.7
      const root = new Vector3(
        Math.cos(a) * bulk * 0.47,
        0.06 - 0.5 * t * t + Math.sin(a) * bulk * 0.43,
        -0.2 + t * 1.15,
      )
      const tip = root.clone().add(new Vector3(Math.cos(a) * 0.1, Math.sin(a) * 0.1 - 0.02, 0.15))
      const bright = stripe(root.y, root.z)
      b.shaded(
        branch([root, tip], 0.05, 0.004, 4, 1),
        bright ? "#ffb42a" : "#3a1a34",
        bright ? "#ffe68a" : "#6a3458",
      )
    }
    b.joint()
    b.tinted(lump(0.46, 3, 0.16, 4).translate(0, 0.06, -0.18), ({ y }) =>
      y > 0 ? "#ffd24a" : "#f0962a",
    )
    for (let k = 0; k < 70; k++) {
      // Touffes de poils
      const u = (k + 0.5) / 70
      const y = 1 - 2 * u
      const r = Math.sqrt(1 - y * y)
      const a = k * 2.4
      const n = new Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
      const root = n
        .clone()
        .multiplyScalar(0.42)
        .add(new Vector3(0, 0.06, -0.18))
      const tip = n
        .clone()
        .multiplyScalar(0.62)
        .add(new Vector3(0, 0.06, -0.12))
      b.shaded(branch([root, tip], 0.07, 0.005, 4, 1), "#ffb42a", "#ffe68a")
    }
    b.ball(0.33, "#3a1a34", [0, 0.1, -0.68])
    for (const s of [-1, 1]) {
      glow.ball(0.15, CREAM, [s * 0.17, 0.17, -0.87], 1.2, 1.2)
      b.ball(0.08, INK, [s * 0.18, 0.18, -0.99], 1, 1.2)
      b.ball(0.06, PINK, [s * 0.25, 0, -0.92])
      b.joint([s * 0.12, 0.34, -0.8], [0, 0.2, s, 3])
      b.shaded(
        branch(
          [
            new Vector3(s * 0.12, 0.34, -0.8),
            new Vector3(s * 0.24, 0.56, -1),
            new Vector3(s * 0.3, 0.55, -1.22),
          ],
          0.03,
          0.018,
          5,
          6,
        ),
        INK,
        INK,
      )
      glow.joint([s * 0.12, 0.34, -0.8], [0, 0.2, s, 3])
      glow.ball(0.06, AMBER, [s * 0.3, 0.55, -1.22], 2.2)
      glow.joint()
      // Pattes ballantes, avec leurs pelotes de pollen
      for (const [k, z] of [-0.4, -0.12, 0.16].entries()) {
        b.joint([s * 0.2, -0.25, z], [0, 0.35, k + s, 4.2])
        b.shaded(
          branch(
            [
              new Vector3(s * 0.2, -0.25, z),
              new Vector3(s * 0.36, -0.48, z + 0.03),
              new Vector3(s * 0.3, -0.72, z + 0.12),
            ],
            0.045,
            0.03,
            5,
            6,
          ),
          INK,
          "#5a2a48",
        )
        if (k === 2) b.ball(0.12, "#ffa82a", [s * 0.3, -0.66, z + 0.1])
      }
      b.joint()
    }
    // Chapeau de paille
    b.tube(0.42, 0.46, 0.05, "#e8a848", [0, 0.42, -0.62], [-0.18, 0, 0], 1, 18)
    b.tube(0.2, 0.27, 0.24, "#ffd078", [0, 0.54, -0.6], [-0.18, 0, 0], 1, 14)
    b.tube(0.275, 0.28, 0.08, "#e0324e", [0, 0.47, -0.61], [-0.18, 0, 0], 1, 14)

    const w = new Batch({ joints: true })
    for (const s of [-1, 1])
      for (const [k, long] of [0.98, 0.66].entries()) {
        const z = -0.2 + k * 0.26
        w.joint([s * 0.18, 0.42, z], [2, 0.62, s > 0 ? k * 0.7 : Math.PI + k * 0.7, 38])
        w.tinted(
          new CylinderGeometry(0.5, 0.5, 0.02, 18)
            .scale(long, 1, 0.52)
            .rotateY(s * (0.35 - k * 0.8))
            .translate(s * (0.18 + long * 0.48), 0.5, z + 0.05 + k * 0.12),
          (p) => (Math.abs(p.x) > long * 0.75 ? "#ffd0f0" : "#c8f4ff"),
          1.15,
        )
      }
    const glass = glowing({ clock: this.clock, joints: true })
    glass.transparent = true
    glass.opacity = 0.6
    glass.depthWrite = false
    this.wings = new Mesh(w.geometry(), glass)
    this.object.add(
      new Mesh(b.geometry(), painted({ both: true, grain: 0.5, clock: this.clock, joints: true })),
      new Mesh(glow.geometry(), glowing({ clock: this.clock, joints: true })),
      this.wings,
      aura(halo, "#ffc04a", 3.4),
      new PointLight("#ffc060", 50, 15, 1.8),
    )
  }

  update(stride: Stride) {
    const speed = this.bearing.apply(this.object, stride, 0.5)
    this.clock.value += stride.dt * (1 + speed * 0.25)
    // Vol de bourdon : il flotte en huit, le nez vers le sol quand il file.
    this.object.position.y += Math.sin(stride.time * 3.1) * 0.1
    this.object.rotation.x -= Math.min(speed, 1.6) * 0.22
    this.object.rotation.z += Math.sin(stride.time * 2.3) * 0.07
  }
}
