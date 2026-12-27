import {
  BoxGeometry,
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  Path,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three"
import { Batch, type Vec } from "../../world/build"
import { glowing } from "../../world/motion"
import { painted } from "../../world/paint"
import { AMBER, CREAM, CYAN, INK, PINK } from "../../world/palette"
import { type Random, seeded } from "../../world/random"
import { branch, grow, lathe, lump } from "../../world/shapes"
import {
  BRIDGE,
  BUILDINGS,
  FARM,
  fromPath,
  height,
  MILL,
  PATH,
  river,
  SCARECROW,
  SILO,
  TREES,
  WATERMILL,
} from "./plan"
import { STONE, STRAW, WOOD } from "./tones"

type Pen = { solid: Batch; glow: Batch; random: Random }

/** Hauteur du tablier, en dos d'âne. */
export const deckAt = (x: number) => BRIDGE.deck - 1.5 * ((x - BRIDGE.x) / BRIDGE.half) ** 2

function lampion({ solid, glow }: Pen, [x, y, z]: Vec, color: string, size = 1) {
  glow.ball(0.24 * size, color, [x, y, z], 1.8, 1.15)
  solid.tube(0.12 * size, 0.14 * size, 0.07, INK, [x, y + 0.29 * size, z], undefined, 1, 8)
  solid.tube(0.14 * size, 0.12 * size, 0.07, INK, [x, y - 0.29 * size, z], undefined, 1, 8)
}

/** Guirlande de lampions entre deux points. */
function garland(pen: Pen, from: Vec, to: Vec, sag: number, count: number, colors: string[]) {
  pen.solid.cable(from, to, sag, INK, 0.03)
  // Les lampions dansent sous leur fil.
  pen.solid.bend = pen.glow.bend = () => 0.07
  for (let i = 1; i < count; i++) {
    const t = i / count
    const at = (k: number) => from[k] + (to[k] - from[k]) * t
    lampion(
      pen,
      [at(0), at(1) - sag * 4 * t * (1 - t) - 0.3, at(2)],
      colors[i % colors.length],
      0.75,
    )
  }
  pen.solid.bend = pen.glow.bend = undefined
}

function windowAt({ solid, glow }: Pen, place: (g: BufferGeometry) => BufferGeometry, w = 0.9) {
  const paint = (g: BufferGeometry, color: string, gain = 1) => {
    ;(gain === 1 ? solid : glow).shaded(place(g), color, color, gain)
  }
  paint(new BoxGeometry(w, w * 1.3, 0.1), "#ffbe58", 1.35)
  paint(new BoxGeometry(w * 1.3, 0.14, 0.26).translate(0, w * 0.72, 0), WOOD)
  paint(new BoxGeometry(w * 1.4, 0.16, 0.34).translate(0, -w * 0.72, 0), WOOD)
  for (const s of [-1, 1]) {
    paint(new BoxGeometry(0.12, w * 1.4, 0.2).translate(s * w * 0.55, 0, 0), WOOD)
    // Volets ouverts
    paint(new BoxGeometry(w * 0.5, w * 1.3, 0.1).translate(s * w * 0.92, 0, 0.05), "#2f7f88")
  }
  paint(new BoxGeometry(0.07, w * 1.3, 0.16), WOOD)
  paint(new BoxGeometry(w, 0.07, 0.16), WOOD)
}

/** Moulin à vent. Les ailes tournent, elles sont à part. */
function windmill(pen: Pen, x: number, y: number, z: number, size: number, rich: boolean) {
  const { solid, glow } = pen
  const { height: h, bottom, top } = MILL
  const put = (g: BufferGeometry) => g.scale(size, size, size).translate(x, y, z)
  const radius = (v: number) => bottom + (top - bottom) * (v / h)
  const ring = (a: number, b: number, low: string, high: string, sides = 16, grow = 0) =>
    solid.shaded(
      put(
        new CylinderGeometry(radius(b) + grow, radius(a) + grow, b - a, sides).translate(
          0,
          (a + b) / 2,
          0,
        ),
      ),
      low,
      high,
    )
  ring(-2, 4, "#5a4470", "#a88aa0")
  ring(4, h, "#d08a78", "#fff0d6")
  ring(h - 0.5, h, WOOD, WOOD, 16, 0.15)
  if (rich) {
    // Pierres apparentes et lattes
    for (let i = 0; i < 70; i++) {
      const v = 0.2 + (i % 7) * 0.55
      const a = (i / 10) * 6.28 * 1.02 + (i % 7) * 0.31
      const r = radius(v) + 0.02
      solid.shaded(
        put(new BoxGeometry(0.9 + (i % 3) * 0.25, 0.4, 0.16).translate(0, v, r).rotateY(a)),
        i % 4 ? "#77618c" : "#b894a4",
        i % 4 ? "#96799a" : "#d8b4b4",
      )
    }
    for (const v of [6.4, 8.8, 11.2]) ring(v, v + 0.12, "#b06a68", "#b06a68", 16, 0.05)
    // Galerie, garde-corps et lampions
    solid.shaded(
      put(new CylinderGeometry(5.7, 5.5, 0.28, 20).translate(0, 3.9, 0)),
      WOOD,
      "#a0604c",
    )
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.28
      const g = (b: BufferGeometry) => put(b.rotateY(a))
      solid.shaded(g(new BoxGeometry(0.12, 1, 0.12).translate(0, 4.5, 5.5)), WOOD, "#a0604c")
      solid.shaded(g(new BoxGeometry(1.76, 0.12, 0.14).translate(0, 5, 5.45)), WOOD, "#c07a58")
      if (i % 2 === 0) {
        solid.shaded(
          g(new BoxGeometry(0.16, 2.6, 0.16).rotateX(0.62).translate(0, 2.8, 4.9)),
          WOOD,
          "#a0604c",
        )
        const p: Vec = [x + Math.sin(a) * 5.55 * size, y + 3.35, z + Math.cos(a) * 5.55 * size]
        lampion(pen, p, i % 4 ? AMBER : PINK, 0.9)
      }
    }
    for (const [v, a] of [
      [6, 0.55],
      [6.6, -0.75],
      [9.6, 0.1],
      [9, 1.9],
      [6.4, 2.9],
      [9.8, -2.2],
      [12, -0.6],
      [12, 0.7],
    ])
      windowAt(pen, (g) => put(g.translate(0, v, radius(v) + 0.05).rotateY(a)))
    // Porte et son auvent
    solid.shaded(put(new BoxGeometry(1.9, 3, 0.3).translate(0, 1.3, 4.35)), WOOD, "#8a4a44")
    glow.shaded(put(new BoxGeometry(1.3, 2.5, 0.12).translate(0, 1.25, 4.52)), "#ff9a3a", "#ffd078")
    for (let k = -1; k <= 1; k++)
      solid.shaded(put(new BoxGeometry(0.1, 2.5, 0.16).translate(k * 0.42, 1.25, 4.55)), WOOD, WOOD)
  } else
    for (const v of [5, 8, 11])
      glow.shaded(
        put(new BoxGeometry(0.9, 1.2, 0.1).translate(0, v, radius(v) + 0.05)),
        AMBER,
        AMBER,
        1.4,
      )
  // Calotte de bardeaux
  const cap = lathe(
    [
      [top + 0.55, h - 0.1],
      [top + 0.5, h + 0.35],
      [top + 0.05, h + 1.5],
      [top * 0.66, h + 2.8],
      [top * 0.28, h + 3.6],
      [0, h + 3.9],
    ],
    16,
  )
  solid.shaded(put(cap), "#1f5f70", "#5fc0b0")
  solid.shaded(
    put(new CylinderGeometry(0.42, 0.42, 3.4, 10).rotateX(Math.PI / 2).translate(0, h - 0.8, 2.9)),
    WOOD,
    WOOD,
  )
  solid.shaded(put(new CylinderGeometry(0.05, 0.08, 1.8, 6).translate(0, h + 4.6, 0)), INK, INK)
  glow.ball(0.2 * size, PINK, [x, y + (h + 5.5) * size, z], 2.4)
}

/** Ailes à claire-voie, à moitié tendues de toile. */
export function sails() {
  const sail = new Batch()
  for (let k = 0; k < 4; k++) {
    const place = (g: BufferGeometry) => g.rotateZ((k / 4) * Math.PI * 2)
    sail.shaded(place(new BoxGeometry(0.26, 9.4, 0.2).translate(0, 4.7, 0)), "#4a2034", "#a0584a")
    sail.shaded(
      place(new BoxGeometry(1.5, 6.6, 0.05).translate(1, 5.8, -0.04)),
      "#e0705a",
      "#fff0cc",
    )
    for (let j = 0; j < 8; j++)
      sail.shaded(
        place(new BoxGeometry(2.2, 0.09, 0.12).translate(0.75, 2.4 + j * 0.96, 0.05)),
        "#4a2034",
        "#8a4644",
      )
    for (const x of [1.75, -0.35])
      sail.shaded(
        place(new BoxGeometry(0.1, 6.9, 0.12).translate(x, 5.8, 0.05)),
        "#4a2034",
        "#8a4644",
      )
  }
  sail.tube(0.62, 0.7, 0.7, WOOD, [0, 0, 0.1], [Math.PI / 2, 0, 0], 1, 14)
  sail.ball(0.36, STRAW, [0, 0, 0.5], 1.2)
  return sail.geometry()
}

const gable = (span: number, rise: number, deep: number) => {
  const s = new Shape()
  s.moveTo(-span / 2, 0)
  s.lineTo(span / 2, 0)
  s.lineTo(0, rise)
  return new ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2)
}

/** Maison à colombages : soubassement, pans de bois, toit de tuiles, fenêtres allumées. */
function house(
  pen: Pen,
  b: { x: number; z: number; w: number; d: number; wall: number; roof: number },
  along: "x" | "z",
  tones: { wall: [string, string]; roof: [string, string] },
) {
  const { solid, random } = pen
  const y = Math.max(height(b.x, b.z), 0)
  const turn = along === "x" ? Math.PI / 2 : 0
  const span = along === "x" ? b.d : b.w
  const deep = along === "x" ? b.w : b.d
  const put = (g: BufferGeometry) => g.rotateY(turn).translate(b.x, y, b.z)
  const box = (size: Vec, at: Vec, low: string, high = low, tilt = 0) =>
    solid.shaded(put(new BoxGeometry(...size).rotateZ(tilt).translate(...at)), low, high)
  box([span, b.wall + 3, deep], [0, b.wall / 2 - 1.5, 0], ...tones.wall)
  box([span + 0.35, 4, deep + 0.35], [0, -1.1, 0], "#54406a", STONE)
  solid.shaded(put(gable(span, b.roof, deep).translate(0, b.wall, 0)), ...tones.wall)
  // Pans de bois
  const front = deep / 2 + 0.04
  const flank = span / 2 + 0.04
  for (const s of [-1, 1]) {
    box([span + 0.2, 0.24, 0.16], [0, b.wall, s * front], WOOD)
    box([span + 0.2, 0.2, 0.16], [0, b.wall * 0.52, s * front], WOOD)
    for (const u of [-0.48, -0.18, 0.18, 0.48])
      box([0.22, b.wall, 0.16], [u * span, b.wall / 2, s * front], WOOD)
    box([0.2, b.roof * 0.86, 0.16], [0, b.wall + b.roof * 0.43, s * front], WOOD)
    box([0.16, b.wall * 0.62, 0.15], [span * 0.33, b.wall * 0.26, s * front], WOOD, WOOD, 0.7)
    box([0.16, b.wall * 0.62, 0.15], [-span * 0.33, b.wall * 0.26, s * front], WOOD, WOOD, -0.7)
    for (let v = -deep / 2; v <= deep / 2 + 0.01; v += deep / 4)
      box([0.16, b.wall, 0.22], [s * flank, b.wall / 2, v], WOOD)
    box([0.16, 0.22, deep], [s * flank, b.wall * 0.52, 0], WOOD)
  }
  // Tuiles : des rangs qui se chevauchent, un peu irréguliers
  const slope = Math.hypot(span / 2, b.roof)
  const angle = Math.atan2(b.roof, span / 2)
  const rows = Math.round(slope / 0.62)
  for (const s of [-1, 1])
    for (let i = 0; i <= rows; i++) {
      const t = (i - 0.6) / rows
      const cols = Math.round(deep / 1.5)
      for (let k = 0; k < cols; k++) {
        const wide = (deep + 1.3) / cols
        const tone = random.pick([tones.roof[0], tones.roof[1], tones.roof[1]])
        const g = new BoxGeometry(0.78, 0.16, wide * 0.97)
          .rotateZ(-s * (angle - 0.13))
          .translate(
            s * (span / 2) * (1 - t),
            b.wall + b.roof * t + 0.14 + random.range(0, 0.05),
            (k + 0.5) * wide - (deep + 1.3) / 2,
          )
        solid.shaded(put(g), tone, tones.roof[1])
      }
    }
  box([0.4, 0.3, deep + 1.4], [0, b.wall + b.roof + 0.22, 0], WOOD)
  for (const s of [-1, 1]) {
    for (const u of [-0.33, 0.33])
      windowAt(pen, (g) => {
        g.translate(u * span, b.wall * 0.74, front + 0.02)
        return put(s < 0 ? g.rotateY(Math.PI) : g)
      })
    windowAt(
      pen,
      (g) => {
        g.translate(0, b.wall + b.roof * 0.35, front + 0.12)
        return put(s < 0 ? g.rotateY(Math.PI) : g)
      },
      0.7,
    )
    for (const v of [-0.25, 0.25])
      windowAt(pen, (g) =>
        put(g.translate(v * deep, b.wall * 0.74, flank + 0.02).rotateY((s * Math.PI) / 2)),
      )
  }
  return put
}

function tree(pen: Pen, t: (typeof TREES)[number], seed: number) {
  const { solid, random } = pen
  const y = height(t.x, t.z)
  const s = t.size
  solid.bend = (v) => Math.max(v - y - 1, 0) ** 1.3 * (t.kind === "poplar" ? 0.016 : 0.013)
  if (t.kind === "poplar") {
    solid.tube(0.16, 0.3, 3, WOOD, [t.x, y + 1, t.z], undefined, 1, 7)
    // Un fuseau, puis des plumets de feuilles dressés contre lui
    solid.shaded(
      lump(1.35 * s, 3, 0.12, seed, 4.9).translate(t.x, y + 7.6 * s, t.z),
      "#174a50",
      "#a8b85a",
    )
    for (let k = 0; k < 26; k++) {
      const v = k / 26
      const a = k * 2.4
      const r = 1.05 * Math.sin((0.12 + v * 0.84) * Math.PI) ** 0.7 * s
      const g = lump(random.range(0.42, 0.62) * s, 2, 0.2, seed + k, 2.7)
      g.translate(t.x + Math.cos(a) * r, y + (2.2 + v * 10.4) * s, t.z + Math.sin(a) * r)
      solid.shaded(g, "#1f5f58", k % 4 ? "#7fae58" : "#dcc85e")
    }
    return
  }
  const { limbs, tips } = grow(random, {
    start: new Vector3(t.x, y - 0.4, t.z),
    direction: new Vector3(random.range(-0.15, 0.15), 1, random.range(-0.15, 0.15)),
    length: 3.6 * s,
    radius: 0.55 * s,
    levels: 3,
    split: 3,
    spread: 0.85,
    lift: 0.3,
  })
  for (const l of limbs) solid.shaded(branch(l.points, l.from, l.to, 7, 5), "#3a1f3a", "#8a5258")
  if (t.kind === "oak") {
    for (const [i, p] of tips.entries()) {
      const g = lump(random.range(1.5, 2.15) * s, 3, 0.26, seed + i * 3, 0.78)
      g.translate(p.x, p.y + 0.2, p.z)
      const warm = random.chance(0.35)
      solid.shaded(g, "#1f5a55", warm ? "#e8b850" : "#8fbc58")
      // Petites touffes en couronne : la silhouette se découpe
      for (let k = 0; k < 4; k++) {
        const a = k * 1.57 + i
        const r = random.range(1.2, 1.7) * s
        const leaf = lump(random.range(0.55, 0.85) * s, 2, 0.3, seed + i + k, 0.8)
        leaf.translate(p.x + Math.cos(a) * r, p.y + random.range(-0.2, 1.1), p.z + Math.sin(a) * r)
        solid.shaded(leaf, "#2a6f58", warm ? "#ffcf66" : "#b4d468")
      }
    }
    return
  }
  // Saule : une coiffe, et des rideaux de feuilles qui tombent vers l'eau
  const top = y + 8 * s
  solid.shaded(lump(3 * s, 3, 0.2, seed, 0.62).translate(t.x, top - 0.5, t.z), "#2f7f68", "#c8e078")
  for (let k = 0; k < 120; k++) {
    const a = k * 2.4
    const d = (1.6 + 2.1 * Math.sqrt((k % 23) / 23)) * s
    const x = t.x + Math.cos(a) * d
    const z = t.z + Math.sin(a) * d
    const start = top - 0.2 - d * 0.32
    solid.bend = (v) => 0.09 + Math.max(start - v, 0) * 0.1
    const long = Math.min(random.range(3, 6) * s, start - Math.max(height(x, z), 0.1) - 0.4)
    solid.shaded(
      branch(
        [
          new Vector3(x, start, z),
          new Vector3(x + Math.cos(a) * 0.7, start - long * 0.45, z + Math.sin(a) * 0.7),
          new Vector3(x + Math.cos(a) * 0.55, start - long, z + Math.sin(a) * 0.55),
        ],
        random.range(0.1, 0.19),
        0.03,
        5,
        5,
      ),
      "#2a8a70",
      "#b8dc70",
    )
  }
}

function bridge(pen: Pen) {
  const { solid, random } = pen
  const { x, z, half, width } = BRIDGE
  const s = new Shape()
  const top = (u: number, up: number) => deckAt(x + u) + up
  s.moveTo(-half, 0.4)
  for (let u = -half; u <= half; u += half / 10) s.lineTo(u, top(u, 0))
  s.lineTo(half, 0.4)
  s.lineTo(5.6, 0.4)
  s.lineTo(5.6, -1.4)
  const arch = new Path().absellipse(0, -0.2, 5.3, 3.35, 0, Math.PI, false, 0)
  for (const p of arch.getPoints(24)) s.lineTo(p.x, p.y)
  s.lineTo(-5.6, -1.4)
  s.lineTo(-5.6, 0.4)
  const at = (g: BufferGeometry) => g.translate(x, 0, z)
  solid.shaded(
    at(new ExtrudeGeometry(s, { depth: width, bevelEnabled: false }).translate(0, 0, -width / 2)),
    "#4f3f6a",
    "#a88aa0",
  )
  for (const side of [-1, 1]) {
    const face = side * (width / 2 + 0.05)
    // Claveaux de l'arche
    for (let k = 0; k <= 16; k++) {
      const a = (k / 16) * Math.PI
      const tone = random.pick(["#c8a0a8", "#a884a0", "#e0b8b0"])
      solid.shaded(
        at(
          new BoxGeometry(0.62, 0.9, 0.26)
            .rotateZ(a - Math.PI / 2)
            .translate(Math.cos(a) * 5.72, Math.sin(a) * 3.62 - 0.2, face),
        ),
        tone,
        tone,
      )
    }
    // Parapet de pierres dressées
    for (let u = -half + 0.4; u < half; u += 0.86) {
      const tone = random.pick(["#b894a4", "#9a7c9c", "#d8b0ac"])
      solid.shaded(
        at(
          new BoxGeometry(0.8, 0.85 + random.range(0, 0.14), 0.4)
            .rotateZ(-u * 0.04)
            .translate(u, top(u, 0.4), side * (width / 2 - 0.12)),
        ),
        "#6a5480",
        tone,
      )
    }
    for (const u of [-half + 0.3, half - 0.3]) {
      const y = top(u, 0)
      solid.box([0.7, 2.4, 0.7], "#8a6e94", [x + u, y + 0.5, z + side * (width / 2 - 0.1)])
      lampion(pen, [x + u, y + 2.1, z + side * (width / 2 - 0.1)], AMBER, 1.3)
    }
    garland(
      pen,
      [x - half + 0.3, top(-half, 2.4), z + side * 2.2],
      [x + half - 0.3, top(half, 2.4), z + side * 2.2],
      -0.9,
      9,
      [CYAN, AMBER, PINK],
    )
  }
}

function farm(pen: Pen) {
  const { solid, glow, random } = pen
  house(pen, BUILDINGS.house, "x", {
    wall: ["#c88a80", "#fff0d8"],
    roof: ["#8a2a48", "#e86a4a"],
  })
  const h = BUILDINGS.house
  const ground = height(h.x, h.z)
  solid.shaded(
    new BoxGeometry(1.1, 3.4, 1.1).translate(h.x + 3.4, ground + h.wall + h.roof, h.z + 0.6),
    "#7a4a6a",
    "#d89a90",
  )
  const put = house(pen, BUILDINGS.barn, "z", {
    wall: ["#8a2038", "#e0564a"],
    roof: ["#2a4a78", "#5f8ab0"],
  })
  // Grandes portes de la grange, entrouvertes sur la lumière
  for (const s of [-1]) {
    const face = s * (BUILDINGS.barn.d / 2 + 0.14)
    glow.shaded(
      put(new BoxGeometry(2.6, 3, 0.1).translate(0, 1.5, face)),
      "#ff8a30",
      "#ffd070",
      1.2,
    )
    for (const k of [-1, 1]) {
      solid.shaded(
        put(new BoxGeometry(1.5, 3.1, 0.14).translate(k * 1.9, 1.55, face * 1.02)),
        "#6a1a34",
        "#b83a40",
      )
      for (const tilt of [-1.1, 1.1])
        solid.shaded(
          put(
            new BoxGeometry(0.14, 3.2, 0.1)
              .rotateZ(tilt * 0.42)
              .translate(k * 1.9, 1.55, face * 1.04),
          ),
          CREAM,
          CREAM,
        )
    }
  }
  // Silo
  solid.shaded(
    new CylinderGeometry(SILO.r, SILO.r, SILO.height + 2, 18).translate(
      SILO.x,
      2.4 + SILO.height / 2 - 1,
      SILO.z,
    ),
    "#4a6a88",
    "#c0dcd0",
  )
  for (let k = 0; k < 7; k++)
    solid.add(new TorusGeometry(SILO.r + 0.03, 0.07, 5, 24).rotateX(Math.PI / 2), "#3a4a70", [
      SILO.x,
      3 + k * 1.35,
      SILO.z,
    ])
  solid.shaded(
    new SphereGeometry(SILO.r + 0.12, 18, 8, 0, 6.3, 0, 1.57)
      .scale(1, 0.75, 1)
      .translate(SILO.x, 2.4 + SILO.height, SILO.z),
    "#a83a50",
    "#ff8a6a",
  )
  garland(
    pen,
    [SILO.x + 1.5, 9, SILO.z + 1.6],
    [BUILDINGS.barn.x - 3.4, 7.2, BUILDINGS.barn.z - 5],
    1.7,
    12,
    [AMBER, PINK, AMBER, CYAN],
  )
  // Tournesols contre la maison
  for (let k = 0; k < 46; k++) {
    const x = h.x - 5.4 + (k % 16) * 0.72 + random.range(-0.2, 0.2)
    const z = h.z + 4.6 + Math.floor(k / 16) * 0.85 + random.range(-0.2, 0.2)
    if (Math.abs(x - h.x) < 1.2) continue
    const y = height(x, z)
    const up = random.range(1.7, 2.5)
    solid.bend = glow.bend = (v) => Math.max(v - y, 0) * 0.055
    solid.tube(0.05, 0.06, up, "#3f8a50", [x, y + up / 2, z], undefined, 1, 5)
    glow.add(
      new CylinderGeometry(0.5, 0.42, 0.06, 9).rotateX(1.3),
      "#ffa81a",
      [x, y + up, z],
      [0, 0, k],
    )
    solid.add(new CylinderGeometry(0.22, 0.22, 0.1, 10).rotateX(1.3), "#5a2440", [
      x,
      y + up + 0.02,
      z + 0.06,
    ])
    solid.add(new SphereGeometry(0.3, 6, 4).scale(1, 0.25, 0.5), "#4a9a54", [x + 0.2, y + 1, z])
  }
  // Linge qui sèche entre deux piquets
  solid.bend = glow.bend = undefined
  const line = { x: h.x - 13.5, z: h.z + 7 }
  const foot = height(line.x, line.z)
  for (const s of [-1, 1])
    solid.box([0.14, 2.9, 0.14], WOOD, [line.x + s * 3.4, foot + 1.4, line.z])
  solid.cable(
    [line.x - 3.4, foot + 2.75, line.z],
    [line.x + 3.4, foot + 2.75, line.z],
    0.12,
    INK,
    0.03,
  )
  for (const [k, tone] of ["#ff7ab0", CREAM, CYAN, "#ffc04a", "#c9a6ff"].entries()) {
    const top = foot + 2.66
    solid.bend = (v) => Math.max(top - v, 0) * 0.17
    solid.add(new BoxGeometry(0.98, 1.5 - (k % 2) * 0.4, 0.04, 3, 6, 1), tone, [
      line.x - 2.5 + k * 1.25,
      top - (1.5 - (k % 2) * 0.4) / 2,
      line.z,
    ])
  }
  solid.bend = undefined
  // Charrette de foin
  const cx = FARM.x - 3
  const cz = FARM.z + 9
  const y = height(cx, cz)
  solid.box([3.4, 0.22, 1.9], "#9a5a48", [cx, y + 1.1, cz])
  for (const s of [-1, 1]) {
    solid.box([3.4, 0.6, 0.12], WOOD, [cx, y + 1.5, cz + s * 0.95])
    solid.add(new TorusGeometry(0.75, 0.11, 6, 18), WOOD, [cx + 0.3, y + 0.75, cz + s * 1.15])
    for (let k = 0; k < 4; k++)
      solid.box([1.4, 0.09, 0.08], WOOD, [cx + 0.3, y + 0.75, cz + s * 1.15], [0, 0, k * 0.785])
  }
  solid.shaded(
    lump(1.35, 3, 0.2, 8, 0.72)
      .scale(1.25, 1, 0.8)
      .translate(cx, y + 2, cz),
    "#c0702c",
    "#ffdc70",
  )
  solid.box([2.2, 0.12, 0.12], WOOD, [cx - 2.6, y + 0.9, cz], [0, 0, 0.16])
}

function scarecrow({ solid, glow }: Pen) {
  const { x, z } = SCARECROW
  const y = height(x, z)
  solid.bend = glow.bend = (v) => Math.max(v - y - 0.5, 0) * 0.045
  solid.box([0.16, 3.6, 0.16], WOOD, [x, y + 1.6, z])
  solid.box([3.2, 0.14, 0.14], WOOD, [x, y + 2.6, z], [0, 0, 0.05])
  solid.shaded(
    new CylinderGeometry(0.42, 0.85, 1.7, 9).translate(x, y + 2.1, z),
    "#5a2a78",
    "#c0508a",
  )
  for (const s of [-1, 1]) {
    solid.tube(0.24, 0.34, 1.2, "#c0508a", [x + s * 0.75, y + 2.6, z], [0, 0, s * 1.5], 1, 8)
    solid.add(new ConeGeometry(0.24, 0.6, 6).rotateZ(s * 1.6), STRAW, [x + s * 1.55, y + 2.6, z])
    glow.ball(0.07, CYAN, [x + s * 0.16, y + 3.45, z + 0.38], 3)
  }
  solid.ball(0.42, "#ffd890", [x, y + 3.35, z])
  solid.tube(0.85, 0.95, 0.09, "#d8903a", [x, y + 3.65, z], [0.1, 0, 0.08], 1, 14)
  solid.tube(0.12, 0.45, 0.95, "#d8903a", [x + 0.06, y + 4.1, z], [0.1, 0, -0.15], 1, 12)
  solid.tube(0.46, 0.48, 0.16, "#c0304a", [x, y + 3.78, z], [0.1, 0, 0.05], 1, 12)
  solid.bend = glow.bend = undefined
}

/** Bottes rondes, clôtures et poteaux lumineux le long du chemin. */
function details(pen: Pen) {
  const { solid, random } = pen
  const bales: [number, number, number][] = [
    [2, 32, 0.4],
    [5.5, 30, 1.3],
    [-8, 24, 2.1],
    [27, 12, 0.7],
    [29.5, 14.5, 2.4],
    [-28, 14, 1.8],
    [-4, -12, 0.3],
    [28, 62, 1],
    [-44, 22, 0.5],
    [31, -12, 2.7],
  ]
  for (const [x, z, turn] of bales) {
    const y = height(x, z) + 1.12
    solid.shaded(
      new CylinderGeometry(1.25, 1.25, 1.7, 20)
        .rotateX(Math.PI / 2)
        .rotateY(turn)
        .translate(x, y, z),
      "#a85a30",
      "#ffd468",
    )
    for (const s of [-1, 1])
      for (const r of [0.4, 0.8, 1.12])
        solid.add(
          new TorusGeometry(r, 0.045, 4, 18).translate(0, 0, s * 0.86).rotateY(turn),
          "#8a4428",
          [x, y, z],
        )
  }
  for (let i = 1; i < PATH.length; i++) {
    const [ax, az] = PATH[i - 1]
    const [bx, bz] = PATH[i]
    const long = Math.hypot(bx - ax, bz - az)
    const nx = (bz - az) / long
    const nz = -(bx - ax) / long
    let before: Vec | undefined
    for (let d = 0; d <= long; d += 2.3) {
      const x = ax + ((bx - ax) * d) / long + nx * 2.1
      const z = az + ((bz - az) * d) / long + nz * 2.1
      if (Math.abs(x - river(z)) < 11.5 || fromPath(x, z) < 1.7) {
        before = undefined
        continue
      }
      const y = height(x, z)
      const lean = random.range(-0.06, 0.06)
      solid.box([0.2, 1.5, 0.2], "#a06058", [x, y + 0.6, z], [lean, 0, lean])
      if (before)
        for (const up of [0.55, 1.05]) {
          const a = new Vector3(before[0], before[1] + up, before[2])
          const b = new Vector3(x, y + up, z)
          solid.shaded(branch([a, b], 0.07, 0.06, 5, 1), "#7a4250", "#d08a70")
        }
      before = [x, y, z]
    }
    // Lampadaire de bois à mi-chemin
    const mx = (ax + bx) / 2 - nx * 2.2
    const mz = (az + bz) / 2 - nz * 2.2
    if (Math.abs(mx - river(mz)) > 11) {
      const y = height(mx, mz)
      solid.box([0.18, 3.8, 0.18], WOOD, [mx, y + 1.8, mz])
      solid.box([1.1, 0.12, 0.12], WOOD, [mx + 0.45, y + 3.6, mz])
      lampion(pen, [mx + 0.9, y + 3.1, mz], i % 2 ? AMBER : CYAN, 1.3)
    }
  }
}

/** Village au fond de la vallée, autour de son clocher. */
function village({ solid, glow, random }: Pen) {
  for (let k = 0; k < 24; k++) {
    const x = -34 + (k % 8) * 8 + random.range(-2.5, 2.5)
    const z = -98 - Math.floor(k / 8) * 8 + random.range(-2, 2)
    if (Math.abs(x - river(z)) < 11 || Math.hypot(x + 10, z + 104) < 5) continue
    const y = height(x, z) - 0.6
    const w = random.range(4, 6)
    const h = random.range(3.4, 5)
    const turn = random.range(-0.5, 0.5)
    const put = (g: BufferGeometry) => g.rotateY(turn).translate(x, y, z)
    solid.shaded(put(new BoxGeometry(w, h, 5).translate(0, h / 2, 0)), "#7a4a78", "#f0c0a8")
    solid.shaded(
      put(gable(w + 1, 3.2, 5.8).translate(0, h, 0)),
      "#5a2448",
      random.pick(["#d05a50", "#a03a5a", "#4a7a98"]),
    )
    for (const u of [-0.26, 0.26])
      glow.shaded(
        put(new BoxGeometry(0.8, 1.1, 0.1).translate(u * w, h * 0.55, 2.56)),
        AMBER,
        AMBER,
        1.5,
      )
  }
  const x = -10
  const z = -104
  const y = height(x, z) - 0.5
  solid.shaded(new BoxGeometry(5, 17, 5).translate(x, y + 8.5, z), "#6a4a80", "#f0c8b0")
  solid.shaded(
    new ConeGeometry(4, 10, 4).rotateY(Math.PI / 4).translate(x, y + 22, z),
    "#2a4a70",
    "#6ab0b0",
  )
  glow.box([1.6, 2.6, 0.1], AMBER, [x, y + 13.5, z + 2.56], undefined, 1.5)
  glow.ball(0.3, PINK, [x, y + 27.4, z], 2.4)
}

/** Ponton, barque, nénuphars et pierres dans l'eau. */
function waterside({ solid, glow, random }: Pen) {
  const z = 53
  const x = river(z)
  for (let k = 0; k < 7; k++)
    solid.box([0.62, 0.14, 1.9], k % 2 ? "#b87860" : "#a06454", [x - 7.6 + k * 0.68, 0.75, z])
  for (const s of [-0.85, 0.85])
    for (const u of [-5.6, -3.6]) solid.tube(0.12, 0.12, 2.6, WOOD, [x + u, 0.1, z + s])
  // Barque
  const hull = lathe(
    [
      [0, -0.5],
      [0.55, -0.42],
      [0.85, 0.05],
      [0.95, 0.4],
      [0.82, 0.4],
      [0.7, 0.05],
      [0, -0.2],
    ],
    16,
  )
    .scale(0.95, 1, 2.3)
    .rotateY(0.3)
    .translate(x - 2, 0.3, z - 3.6)
  solid.shaded(hull, "#1f5a70", "#58c0b0")
  solid.box([1.4, 0.1, 0.4], "#d8a070", [x - 2, 0.5, z - 3.4], [0, 0.3, 0])
  glow.ball(0.26, AMBER, [x - 2.6, 1.55, z - 5.3], 2, 1.15)
  solid.tube(0.04, 0.05, 1.5, WOOD, [x - 2.6, 0.8, z - 5.3])
  for (let k = 0; k < 130; k++) {
    const v = random.range(-70, 74)
    if (Math.abs(v - BRIDGE.z) < 5) continue
    const side = random.pick([-1, 1])
    const u = river(v) + side * random.range(2.6, 4.3)
    if (k % 4 === 0) {
      const g = lump(random.range(0.45, 1.05), 2, 0.3, k, 0.6).translate(u + side * 0.9, 0, v)
      solid.shaded(g, "#3a3058", "#a88aa8")
    } else {
      const r = random.range(0.35, 0.65)
      solid.add(new CylinderGeometry(r, r, 0.05, 12, 1, false, 0.4, 5.7), "#3f9a68", [u, 0.05, v])
      if (k % 5 === 0) {
        solid.add(new ConeGeometry(0.2, 0.3, 7).rotateX(Math.PI), "#ff9ac0", [u, 0.24, v])
        glow.ball(0.09, STRAW, [u, 0.36, v], 1.5)
      }
    }
  }
}

export function createBuildings() {
  const object = new Group()
  const pen: Pen = {
    solid: new Batch({ sway: true }),
    glow: new Batch({ sway: true }),
    random: seeded(19),
  }
  const mills = [
    { x: MILL.x, z: MILL.z, y: height(MILL.x, MILL.z), size: 1, rich: true },
    ...[
      [-92, -52, 0.8],
      [96, -44, 0.9],
      [-84, 46, 0.75],
    ].map(([x, z, size]) => ({ x, z, y: height(x, z) - 0.5, size, rich: false })),
  ]
  for (const m of mills) windmill(pen, m.x, m.y, m.z, m.size, m.rich)
  const foot = mills[0].y
  for (const [i, a] of [0.75, -0.75, 2.2, -2.2].entries()) {
    const x = MILL.x + Math.sin(a) * 11
    const z = MILL.z + Math.cos(a) * 11
    const y = height(x, z)
    pen.solid.box([0.18, 3.6, 0.18], WOOD, [x, y + 1.7, z])
    garland(
      pen,
      [MILL.x + Math.sin(a) * 4, foot + 9.5, MILL.z + Math.cos(a) * 4],
      [x, y + 3.4, z],
      0.9,
      8,
      i % 2 ? [AMBER, CYAN] : [AMBER, PINK],
    )
  }
  house(pen, BUILDINGS.mill, "z", {
    wall: ["#8a6a98", "#ffe4cc"],
    roof: ["#2a5a78", "#58a8a8"],
  })
  bridge(pen)
  farm(pen)
  scarecrow(pen)
  details(pen)
  village(pen)
  waterside(pen)
  for (const [i, t] of TREES.entries()) tree(pen, t, i * 11)
  pen.solid.bend = undefined

  const matte = painted({ both: true, grain: 1.2 })
  const bright = glowing()
  object.add(new Mesh(pen.solid.geometry(), matte), new Mesh(pen.glow.geometry(), bright))

  const shape = sails()
  const wheels = mills.map((m, i) => {
    const wheel = new Mesh(shape, matte)
    wheel.position.set(m.x, m.y + (MILL.height - 0.8) * m.size, m.z + 4.7 * m.size)
    wheel.scale.setScalar(m.size)
    wheel.rotation.z = 0.5 + i
    object.add(wheel)
    return wheel
  })

  // Roue à aubes du moulin à eau
  const paddle = new Batch()
  for (const s of [-0.6, 0.6])
    paddle.add(new TorusGeometry(2.9, 0.16, 6, 32).rotateY(Math.PI / 2), "#8a4a48", [s, 0, 0])
  for (let k = 0; k < 14; k++) {
    const place = (g: BufferGeometry) => g.rotateX((k / 14) * Math.PI * 2)
    paddle.shaded(place(new BoxGeometry(1.4, 0.95, 0.12).translate(0, 2.85, 0)), WOOD, "#d08a68")
    if (k % 2 === 0)
      for (const s of [-0.6, 0.6])
        paddle.shaded(place(new BoxGeometry(0.12, 2.9, 0.2).translate(s, 1.45, 0)), WOOD, "#a0604c")
  }
  paddle.tube(0.3, 0.3, 2.2, WOOD, [0, 0, 0], [0, 0, Math.PI / 2])
  const waterwheel = new Mesh(paddle.geometry(), matte)
  waterwheel.position.set(WATERMILL.x - BUILDINGS.mill.w / 2 - 1.1, 2.2, WATERMILL.z + 0.5)
  object.add(waterwheel)

  let angle = 0
  let power = 0
  return {
    object,
    /** Le grand moulin reprend de la vitesse à chaque épi rapporté. */
    update(time: number, dt: number, found: number) {
      power += (found / 12 - power) * Math.min(dt * 0.8, 1)
      angle += dt * (0.06 + power * 1.25)
      wheels.forEach((w, i) => {
        w.rotation.z = i ? time * (0.3 + i * 0.07) : 0.5 + angle
      })
      waterwheel.rotation.x = time * 0.7
    },
  }
}
