import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  type Texture,
} from "three"
import { Batch } from "../../world/build"
import { painted } from "../../world/paint"
import { AMBER, CREAM, CYAN, MAGENTA, PINK, SNOW, TEAL } from "../../world/palette"
import { seeded } from "../../world/random"
import { TREE } from "./plan"

const LAYERS = 30
const BASE = 1.6

export function starGeometry(radius: number, thickness: number) {
  const shape = new Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? radius * 0.46 : radius
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  const bevel = thickness * 0.5
  return new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
  }).translate(0, 0, -thickness / 2)
}

/** Rayon du feuillage à la hauteur t (0 en bas, 1 en haut). */
const spread = (t: number) => TREE.radius * (1 - t) ** 0.88

/** Jupes de branches en dents de scie, plus claires au bout, comme peintes à la main. */
function foliage() {
  const random = seeded(3)
  const position: number[] = []
  const color: number[] = []
  const dark = new Color("#0c4a4c")
  const mid = new Color("#1f8a62")
  const tip = new Color("#7fd07a")
  const snow = new Color(SNOW)
  for (let layer = 0; layer < LAYERS; layer++) {
    const t = layer / LAYERS
    const y = BASE + t * (TREE.height - BASE - 1)
    const radius = spread(t) + 0.25
    const teeth = Math.round(11 + radius * 4)
    const twist = random.range(0, 6)
    for (let i = 0; i < teeth; i++) {
      const a0 = twist + (i / teeth) * Math.PI * 2
      const a1 = twist + ((i + 1) / teeth) * Math.PI * 2
      const am = (a0 + a1) / 2
      const reach = radius * random.range(0.84, 1.08)
      const drop = random.range(0.5, 1.15)
      const inner = radius * 0.3
      const top = [Math.cos(am) * inner * 0.6, y + 1.9, Math.sin(am) * inner * 0.6]
      const left = [Math.cos(a0) * radius * 0.8, y + 0.35, Math.sin(a0) * radius * 0.8]
      const right = [Math.cos(a1) * radius * 0.8, y + 0.35, Math.sin(a1) * radius * 0.8]
      const point = [Math.cos(am) * reach, y - drop * 0.5, Math.sin(am) * reach]
      const end = random.chance(0.16) ? snow : mid.clone().lerp(tip, random.range(0.2, 1))
      const shade = dark.clone().lerp(mid, random.range(0, 0.8))
      for (const [v, c] of [
        [top, dark],
        [right, shade],
        [left, shade],
        [left, shade],
        [right, shade],
        [point, end],
      ] as const) {
        position.push(...v)
        color.push(c.r, c.g, c.b)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3))
  geometry.setAttribute("color", new Float32BufferAttribute(color, 3))
  geometry.computeVertexNormals()
  return geometry
}

/** Le grand sapin. Chaque étoile ramenée rallume un étage de lumières, de bas en haut. */
export class Tree {
  readonly object = new Group()
  private lights: InstancedMesh
  private heights: number[] = []
  private tones: Color[] = []
  private star: Mesh<BufferGeometry, MeshBasicMaterial>
  private halo: Sprite
  private shown = 0
  private needles = new MeshBasicMaterial({ vertexColors: true, side: 2 })

  constructor(halo: Texture) {
    const random = seeded(24)
    this.object.add(new Mesh(foliage(), this.needles))

    const props = new Batch()
    props.tube(0.9, 1.2, 3, "#5a2f3a", [0, 1.5, 0])
    props.tube(
      TREE.radius * 0.93,
      TREE.radius * 0.98,
      0.5,
      "#8a3a5a",
      [0, 0.25, 0],
      undefined,
      1,
      40,
    )
    props.tube(TREE.radius * 0.86, TREE.radius * 0.93, 0.12, SNOW, [0, 0.55, 0], undefined, 1, 40)
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2
      const r = random.range(4.4, 5.5)
      const s = random.range(0.5, 1.1)
      const at = [Math.cos(a) * r, 0.6 + s / 2, Math.sin(a) * r] as const
      const wrap = random.pick([MAGENTA, TEAL, "#d4472e", PINK, CREAM])
      const ribbon = random.pick([CREAM, AMBER, CYAN])
      props.box([s, s, s], wrap, at, [0, -a, 0])
      props.box([s * 1.03, s * 1.03, s * 0.18], ribbon, at, [0, -a, 0])
      props.box([s * 0.18, s * 1.03, s * 1.03], ribbon, at, [0, -a, 0])
    }
    for (let i = 0; i < 130; i++) {
      const t = random.next() ** 1.4 * 0.93
      const a = random.range(0, 7)
      const r = spread(t) + 0.2
      props.ball(random.range(0.14, 0.25), random.pick(["#e0324e", MAGENTA, AMBER, "#e0324e"]), [
        Math.cos(a) * r,
        BASE + t * (TREE.height - BASE - 1) - 0.1,
        Math.sin(a) * r,
      ])
    }
    this.object.add(new Mesh(props.geometry(), painted({ grain: 0.5 })))

    const count = 900
    this.lights = new InstancedMesh(new SphereGeometry(0.15, 7, 6), new MeshBasicMaterial(), count)
    const matrix = new Matrix4()
    for (let i = 0; i < count; i++) {
      // Guirlande en spirale, un peu dispersée
      const t = 1 - (1 - (i + 0.5) / count) ** 0.55
      const a = t * 74 + random.range(-0.25, 0.25)
      const r = spread(t) + random.range(0.15, 0.4)
      this.lights.setMatrixAt(
        i,
        matrix.makeTranslation(
          Math.cos(a) * r,
          BASE + t * (TREE.height - BASE - 1),
          Math.sin(a) * r,
        ),
      )
      this.heights.push(t)
      this.tones.push(new Color(random.pick([AMBER, AMBER, CREAM, "#ff9a4a", PINK, CYAN])))
      this.lights.setColorAt(i, this.tones[i])
    }
    this.object.add(this.lights)

    this.star = new Mesh(starGeometry(1.5, 0.35), new MeshBasicMaterial())
    this.star.position.y = TREE.height + 0.7
    this.halo = new Sprite(
      new SpriteMaterial({
        map: halo,
        color: AMBER,
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    )
    this.halo.position.copy(this.star.position)
    this.object.add(this.star, this.halo)
  }

  update(time: number, dt: number, found: number) {
    // La lumière monte étage par étage au lieu d'apparaître d'un coup.
    this.shown += Math.sign(found - this.shown) * Math.min(Math.abs(found - this.shown), dt * 0.8)
    const level = this.shown / 12
    const tone = new Color()
    for (let i = 0; i < this.heights.length; i++) {
      const lit = this.heights[i] <= level * 1.001 && level > 0
      const edge = lit
        ? Math.max(0, 1 - (level - this.heights[i]) * 14) * (this.shown % 1 ? 1 : 0)
        : 0
      const twinkle = 0.75 + 0.45 * Math.sin(time * 2.6 + i * 1.7)
      tone.copy(this.tones[i]).multiplyScalar(lit ? 2.3 * twinkle + edge * 3 : 0.2)
      this.lights.setColorAt(i, tone)
    }
    if (this.lights.instanceColor) this.lights.instanceColor.needsUpdate = true
    this.needles.color.setScalar(0.62 + level * 0.55)
    const full = level >= 0.999
    this.star.rotation.y = time * 0.7
    this.star.material.color.set(AMBER).multiplyScalar(full ? 2.2 : 0.3)
    this.halo.scale.setScalar(full ? 15 + Math.sin(time * 2) * 1.5 : 0.001)
  }
}
