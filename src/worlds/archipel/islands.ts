import {
  BoxGeometry,
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
} from "three"
import { Batch } from "../../world/build"
import { NOISE } from "../../world/glsl"
import { glowing } from "../../world/motion"
import { painted } from "../../world/paint"
import { AMBER, CREAM, CYAN, INK, PINK } from "../../world/palette"
import { type Random, seeded } from "../../world/random"
import { branch, grow, lathe, lump, warp, wobble } from "../../world/shapes"
import { BRIDGES, ISLANDS, type Island } from "./plan"

const LEAVES = [
  ["#7a1f3a", "#ff6a4a"],
  ["#8a3a1f", "#ffa03a"],
  ["#1f5a5a", "#5ac08a"],
  ["#6a1f5a", "#ff7aa8"],
] as const
const ROOFS = [
  ["#1f4a7a", "#3f8ab0"],
  ["#7a1f4a", "#d0486a"],
  ["#1f5a5f", "#3fa890"],
  ["#4a2a7a", "#8a5ac0"],
] as const

type Pen = { solid: Batch; glow: Batch; random: Random }

/** Rocher taillé en pointe, strates visibles, dessus moussu. */
function rock({ solid, random }: Pen, i: Island, seed: number) {
  const { r } = i
  const profile: [number, number][] = [
    [0.02, -1.35],
    [0.12, -1.18],
    [0.24, -0.95],
    [0.4, -0.72],
    [0.56, -0.5],
    [0.72, -0.32],
    [0.88, -0.18],
    [0.98, -0.08],
    [1, -0.02],
  ]
  const body = warp(
    lathe(
      profile.map(([a, b]) => [a * r, b * r]),
      Math.round(12 + r),
    ),
    (p) => {
      const k =
        1 +
        wobble(p, 5 / r, seed) * 0.2 +
        Math.sin(Math.atan2(p.z, p.x) * 9 + seed + p.y * 0.4) * 0.07
      if (p.y < -0.05 * r) {
        p.x *= k
        p.z *= k
      }
    },
  )
  // Roche à facettes : chaque face garde sa propre normale.
  const faces = body.toNonIndexed()
  faces.computeVertexNormals()
  solid.shaded(faces.translate(i.x, i.y, i.z), "#4a1f6a", "#c8688a")
  // Strates claires
  for (let k = 0; k < 4; k++) {
    const q = 0.16 + k * 0.17
    const rr = r * (0.9 - q * 0.86)
    solid.shaded(
      new TorusGeometry(rr, r * 0.035, 5, 26)
        .rotateX(Math.PI / 2)
        .scale(1, 0.7, 1)
        .translate(i.x, i.y - q * r, i.z),
      "#6a3060",
      "#e08a8a",
    )
  }
  const top = warp(
    lathe(
      [
        [r * 1.02, -0.5],
        [r * 1.05, -0.12],
        [r * 0.98, 0.1],
        [r * 0.6, 0.05],
        [0, 0.02],
      ],
      34,
    ),
    (p) => {
      const l = Math.hypot(p.x, p.z)
      if (l > r * 0.9) {
        const k = 1 + Math.sin(Math.atan2(p.z, p.x) * 13 + seed) * 0.02
        p.x *= k
        p.z *= k
        if (p.y < -0.3) p.y -= (0.5 + 0.5 * Math.sin(Math.atan2(p.z, p.x) * 17 + seed * 2)) * 1.1
      }
    },
  ).translate(i.x, i.y, i.z)
  solid.shaded(top, "#1f7a5a", "#7ad45a")
  // Touffes, cailloux, buissons au bord
  const n = Math.round(r * 3)
  for (let k = 0; k < n; k++) {
    const a = random.range(0, 6.3)
    const d = r * random.range(0.72, 0.99)
    const x = i.x + Math.cos(a) * d
    const z = i.z + Math.sin(a) * d
    const roll = random.next()
    if (roll < 0.45)
      for (let b = 0; b < 4; b++)
        solid.shaded(
          new ConeGeometry(0.09, random.range(0.5, 1.1), 4)
            .rotateZ(random.range(-0.4, 0.4))
            .translate(x + random.range(-0.3, 0.3), i.y + 0.4, z + random.range(-0.3, 0.3)),
          "#2f7a5a",
          "#c8e07a",
        )
    else if (roll < 0.7)
      solid.shaded(
        lump(random.range(0.3, 0.8), 1, 0.3, k, 0.8).translate(x, i.y + 0.15, z),
        "#5a3a7a",
        "#c088b0",
      )
    else {
      const tone = random.pick(LEAVES)
      solid.shaded(
        lump(random.range(0.5, 1), 2, 0.4, k, 0.85).translate(x, i.y + 0.4, z),
        tone[0],
        tone[1],
      )
    }
  }
  // Racines et lianes qui pendent
  for (let k = 0; k < r * 0.9; k++) {
    const a = random.range(0, 6.3)
    const d = r * 0.97
    const s = new Vector3(i.x + Math.cos(a) * d, i.y - 0.5, i.z + Math.sin(a) * d)
    const long = random.range(1.5, 5)
    solid.shaded(
      branch(
        [
          s,
          s.clone().add(new Vector3(0.1, -long / 2, 0.1)),
          s.clone().add(new Vector3(random.range(-0.4, 0.4), -long, 0)),
        ],
        0.09,
        0.03,
        4,
        4,
      ),
      "#8ac86a",
      "#2f6a4a",
    )
  }
}

/** Toit à pans relevés aux coins. */
function roof(
  solid: Batch,
  at: [number, number, number],
  width: number,
  depth: number,
  height: number,
  tone: readonly [string, string],
  turn = 0,
) {
  const g = warp(new BoxGeometry(1, 1, 1, 8, 4, 8), (p) => {
    const t = p.y + 0.5
    const flare = (1 - t) ** 2
    const s = 1 - t * 0.86
    const corner = Math.abs(p.x * 2) ** 3 * Math.abs(p.z * 2) ** 3
    p.x *= s * width * (0.86 + flare * 0.2)
    p.z *= s * depth * (0.86 + flare * 0.2)
    p.y = t * height + corner * flare * height * 0.36
  })
    .rotateY(turn)
    .translate(...at)
  solid.shaded(g, tone[0], tone[1])
  solid.box([width * 0.2, 0.16, depth * 0.2], CREAM, [at[0], at[1] + height, at[2]], [0, turn, 0])
}

function lantern({ solid, glow }: Pen, at: [number, number, number], color: string, size = 1) {
  // Pendue à son fil : le bas se balance plus que le haut.
  const swing = (y: number) => Math.max(at[1] + 0.9 * size - y, 0) * 0.12
  const before = solid.bend
  solid.bend = glow.bend = swing
  glow.ball(0.26 * size, color, at, 1.7, 1.25)
  solid.tube(
    0.15 * size,
    0.15 * size,
    0.08 * size,
    INK,
    [at[0], at[1] + 0.33 * size, at[2]],
    undefined,
    1,
    8,
  )
  solid.tube(
    0.15 * size,
    0.15 * size,
    0.08 * size,
    INK,
    [at[0], at[1] - 0.33 * size, at[2]],
    undefined,
    1,
    8,
  )
  solid.tube(0.012, 0.012, 0.6 * size, INK, [at[0], at[1] + 0.6 * size, at[2]], undefined, 1, 4)
  solid.bend = before
  glow.bend = undefined
}

function house(pen: Pen, x: number, y: number, z: number, turn: number, size: number) {
  const { solid, glow, random } = pen
  const tone = random.pick(ROOFS)
  const c = Math.cos(turn)
  const s = Math.sin(turn)
  const at = (u: number, v: number, w: number): [number, number, number] => [
    x + (u * c + w * s) * size,
    y + v * size,
    z + (-u * s + w * c) * size,
  ]
  const S = (a: number, b: number, d: number): [number, number, number] => [
    a * size,
    b * size,
    d * size,
  ]
  solid.box(S(4, 0.35, 3.4), "#7a5a8a", at(0, 0.17, 0), [0, turn, 0])
  solid.box(S(3.4, 2.1, 2.8), "#e8c0a8", at(0, 1.35, 0), [0, turn, 0])
  for (const u of [-1.7, -0.56, 0.56, 1.7])
    for (const w of [-1.4, 1.4])
      solid.box(S(0.14, 2.1, 0.14), "#5a2440", at(u, 1.35, w), [0, turn, 0])
  solid.box(S(3.6, 0.14, 3), "#5a2440", at(0, 2.35, 0), [0, turn, 0])
  // Panneaux de papier éclairés
  for (const w of [-1.42, 1.42])
    for (const u of [-1.12, 0, 1.12]) {
      glow.box(S(0.86, 1.3, 0.05), u ? AMBER : CREAM, at(u, 1.3, w), [0, turn, 0], 1.15)
      solid.box(S(0.05, 1.3, 0.09), "#5a2440", at(u, 1.3, w), [0, turn, 0])
      solid.box(S(0.86, 0.05, 0.09), "#5a2440", at(u, 1.5, w), [0, turn, 0])
    }
  roof(solid, at(0, 2.35, 0), 5.4 * size, 4.6 * size, 1.7 * size, tone, turn)
  lantern(pen, at(1.95, 1.75, 1.7), "#ff6a3a", size)
  lantern(pen, at(-1.95, 1.75, 1.7), "#ff6a3a", size)
}

/** Petit arbre d'automne ou de printemps. */
function tree(
  pen: Pen,
  x: number,
  y: number,
  z: number,
  size: number,
  tone: readonly [string, string],
) {
  const { solid, random } = pen
  const { limbs, tips } = grow(random, {
    start: new Vector3(x, y - 0.1, z),
    direction: new Vector3(random.range(-0.3, 0.3), 1, random.range(-0.3, 0.3)),
    length: size,
    radius: size * 0.12,
    levels: 3,
    split: 3,
    spread: 0.8,
    lift: 0.3,
  })
  solid.bend = (v) => Math.max(v - y, 0) * 0.045
  for (const l of limbs) solid.shaded(branch(l.points, l.from, l.to, 6, 5), "#3a1a3a", "#7a3a4a")
  tips.forEach((t, k) => {
    solid.shaded(
      lump(size * random.range(0.34, 0.5), 2, 0.45, k + x, 0.7).translate(t.x, t.y, t.z),
      tone[0],
      tone[1],
    )
  })
  solid.bend = undefined
}

function torii({ solid, glow }: Pen, x: number, y: number, z: number, size: number, turn = 0) {
  const g = (b: BufferGeometry) => b.scale(size, size, size).rotateY(turn).translate(x, y, z)
  for (const s of [-1, 1]) {
    solid.shaded(
      g(new CylinderGeometry(0.24, 0.3, 5, 12).translate(s * 2.1, 2.5, 0)),
      "#8a1f3a",
      "#ff5a4a",
    )
    solid.shaded(
      g(new CylinderGeometry(0.36, 0.4, 0.5, 12).translate(s * 2.1, 0.25, 0)),
      INK,
      "#3a1f4a",
    )
  }
  solid.shaded(g(new BoxGeometry(5, 0.34, 0.36).translate(0, 3.9, 0)), "#c0304a", "#ff5a4a")
  const beam = (h: number, w: number, t: number, a: string, b: string) =>
    solid.shaded(
      g(
        warp(new BoxGeometry(w, t, 0.62, 14, 1, 1), (p) => {
          p.y += h + (p.x / 3) ** 2 * 0.32
        }),
      ),
      a,
      b,
    )
  beam(5.1, 6.2, 0.36, "#c0304a", "#ff5a4a")
  beam(5.42, 6.7, 0.24, INK, "#4a2a6a")
  glow.box([0.5 * size, 0.8 * size, 0.1], AMBER, [x, y + 4.5 * size, z], [0, turn, 0], 1.3)
}

function pagoda(pen: Pen, i: Island) {
  const { solid, glow } = pen
  const levels = 5
  solid.box([10, 0.5, 10], "#7a5a8a", [i.x, i.y + 0.25, i.z])
  solid.box([9, 0.4, 9], "#a080b0", [i.x, i.y + 0.65, i.z])
  for (let k = 0; k < levels; k++) {
    const w = 6 - k * 0.72
    const y = i.y + 0.8 + k * 3
    solid.box([w, 2, w], "#d8889a", [i.x, y + 1, i.z])
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        solid.tube(
          0.14,
          0.14,
          2.1,
          "#a02440",
          [i.x + (a * w) / 2, y + 1, i.z + (b * w) / 2],
          undefined,
          1,
          8,
        )
    solid.box([w + 1, 0.12, w + 1], "#a02440", [i.x, y + 0.1, i.z])
    for (const s of [-1, 1]) {
      solid.box([w + 1, 0.07, 0.07], "#ff6a5a", [i.x, y + 0.75, i.z + (s * (w + 0.9)) / 2])
      solid.box([0.07, 0.07, w + 1], "#ff6a5a", [i.x + (s * (w + 0.9)) / 2, y + 0.75, i.z])
      for (const u of [-0.29, 0, 0.29]) {
        glow.box(
          [w * 0.2, 1.15, 0.05],
          AMBER,
          [i.x + u * w, y + 1.1, i.z + (s * (w + 0.04)) / 2],
          undefined,
          1.2,
        )
        glow.box(
          [0.05, 1.15, w * 0.2],
          AMBER,
          [i.x + (s * (w + 0.04)) / 2, y + 1.1, i.z + u * w],
          undefined,
          1.2,
        )
      }
    }
    roof(solid, [i.x, y + 1.95, i.z], w + 3.6, w + 3.6, 1.25, ROOFS[i.r > 9 ? 0 : 1])
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        lantern(
          pen,
          [i.x + a * (w / 2 + 1.45), y + 1.75, i.z + b * (w / 2 + 1.45)],
          k % 2 ? CYAN : "#ff6a3a",
          0.85,
        )
  }
  const top = i.y + 0.8 + levels * 3
  solid.tube(0.07, 0.12, 3, "#ffc04a", [i.x, top + 1.5, i.z], undefined, 1, 7)
  for (let k = 0; k < 4; k++)
    solid.add(new TorusGeometry(0.42 - k * 0.07, 0.06, 5, 14).rotateX(Math.PI / 2), "#ffc04a", [
      i.x,
      top + 1 + k * 0.42,
      i.z,
    ])
  glow.ball(0.22, AMBER, [i.x, top + 3.1, i.z], 2.4)
}

function observatory({ solid, glow }: Pen, i: Island) {
  solid.shaded(
    lathe(
      [
        [3.4, 0],
        [3.2, 0.6],
        [2.7, 0.8],
        [2.5, 4],
        [2.8, 4.2],
        [2.8, 4.6],
      ],
      24,
    ).translate(i.x, i.y, i.z),
    "#6a4a9a",
    "#e0b0c8",
  )
  // Coupole fendue : la fente éclaire
  solid.shaded(
    lathe(
      [
        [2.7, 0],
        [2.62, 0.6],
        [2.2, 1.6],
        [1.3, 2.4],
        [0, 2.7],
      ],
      24,
    ).translate(i.x, i.y + 4.6, i.z),
    "#1f4a7a",
    "#5ab0c0",
  )
  glow.shaded(
    new TorusGeometry(2.72, 0.2, 5, 20, 1.5).rotateY(-0.9).translate(i.x, i.y + 4.6, i.z),
    AMBER,
    CREAM,
    1.5,
  )
  const dir = new Vector3(0.62, 0.75, 0.78).normalize()
  const from = new Vector3(i.x, i.y + 5.2, i.z)
  solid.shaded(
    branch(
      [from, from.clone().addScaledVector(dir, 2.4), from.clone().addScaledVector(dir, 5)],
      0.5,
      0.72,
      14,
      4,
    ),
    "#a03a5a",
    "#ffc04a",
  )
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 6.28
    glow.box(
      [0.5, 1.1, 0.08],
      k % 2 ? AMBER : CYAN,
      [i.x + Math.sin(a) * 2.63, i.y + 2.4, i.z + Math.cos(a) * 2.63],
      [0, a, 0],
      1.4,
    )
  }
}

function furnish(pen: Pen, i: Island, seed: number) {
  const { solid, glow, random } = pen
  const ring = (
    count: number,
    inner: number,
    place: (x: number, z: number, a: number, k: number) => void,
  ) => {
    const start = random.range(0, 6)
    for (let k = 0; k < count; k++) {
      const a = start + (k / count) * 6.28 + random.range(-0.2, 0.2)
      const d = i.r * random.range(inner, 0.84)
      place(i.x + Math.cos(a) * d, i.z + Math.sin(a) * d, a, k)
    }
  }
  const tone = LEAVES[seed % LEAVES.length]
  if (i.kind === "village") {
    house(pen, i.x - 1.6, i.y, i.z - 1, 0.35, i.r / 9)
    house(pen, i.x + i.r * 0.46, i.y, i.z - i.r * 0.3, -0.6, i.r / 11)
    if (i.r > 8) house(pen, i.x + 1, i.y, i.z + i.r * 0.5, -0.1, 0.8)
    ring(5, 0.78, (x, z) => tree(pen, x, i.y, z, 1.5, tone))
  } else if (i.kind === "mill") {
    solid.shaded(
      new CylinderGeometry(1.9, 2.7, 8, 10).translate(i.x, i.y + 4, i.z),
      "#a0608a",
      "#ffe0c0",
    )
    for (let k = 0; k < 4; k++)
      glow.box(
        [0.9, 1.2, 0.1],
        AMBER,
        [i.x, i.y + 1.9 + k * 1.65, i.z + 2.52 - k * 0.17],
        [-0.1, 0, 0],
        1.3,
      )
    solid.shaded(
      new ConeGeometry(2.5, 2.6, 10).translate(i.x, i.y + 9.2, i.z),
      "#8a1f4a",
      "#ff6a5a",
    )
    house(pen, i.x - i.r * 0.52, i.y, i.z + 1.2, 0.5, 0.72)
    ring(4, 0.72, (x, z) => tree(pen, x, i.y, z, 1.4, tone))
  } else if (i.kind === "pagoda") {
    pagoda(pen, i)
    ring(6, 0.8, (x, z) => tree(pen, x, i.y, z, 1.35, tone))
  } else if (i.kind === "shrine") {
    torii(pen, i.x, i.y, i.z + 4.5, 1)
    torii(pen, i.x, i.y, i.z + 7.4, 0.8)
    house(pen, i.x, i.y, i.z - 3, 0, 1.35)
    ring(
      6,
      0.8,
      (x, z, _, k) => Math.abs(x - i.x) > 3 && tree(pen, x, i.y, z, 1.7, LEAVES[k % 2 ? 0 : 3]),
    )
  } else if (i.kind === "bamboo") {
    for (let k = 0; k < 64; k++) {
      const a = k * 2.4
      const d = i.r * 0.86 * Math.sqrt((k + 6) / 70)
      const h = random.range(6, 11)
      const x = i.x + Math.cos(a) * d
      const z = i.z + Math.sin(a) * d
      const lean = random.range(-0.9, 0.9)
      solid.bend = (y) => Math.max(y - i.y, 0) ** 1.6 * 0.013
      solid.shaded(
        branch(
          [
            new Vector3(x, i.y, z),
            new Vector3(x + lean * 0.3, i.y + h * 0.6, z),
            new Vector3(x + lean, i.y + h, z),
          ],
          0.17,
          0.09,
          6,
          5,
        ),
        "#3fae6a",
        "#d8f07a",
      )
      // Plumeaux de feuillage, de plus en plus clairs vers la cime
      for (let j = 0; j < 4; j++) {
        const q = 0.6 + j * 0.14
        const puff = lump(random.range(0.75, 1.25) * (1.15 - j * 0.14), 2, 0.5, k + j, 0.5)
        const side = random.range(-0.55, 0.55)
        puff.translate(x + lean * q * q + side, i.y + h * q, z + random.range(-0.5, 0.5))
        solid.shaded(puff, "#2f9a5a", j > 1 ? "#e6ff7a" : "#8ade6a", 1.15)
      }
      solid.bend = undefined
      if (k % 9 === 0) lantern(pen, [x + 0.5, i.y + 2.6, z], CYAN, 1.1)
    }
  } else if (i.kind === "observatory") {
    observatory(pen, i)
    ring(5, 0.75, (x, z) => tree(pen, x, i.y, z, 1.3, LEAVES[2]))
  } else if (i.kind === "falls" || i.kind === "pond") {
    // Bassin et rochers ; la chute d'eau est dessinée à part.
    glow.shaded(
      new CylinderGeometry(i.r * 0.5, i.r * 0.5, 0.1, 30).translate(i.x, i.y + 0.14, i.z),
      "#1f8aa0",
      "#2fb0b8",
      0.7,
    )
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * 6.28
      if (i.kind === "falls" && Math.abs(a - 1.57) < 0.35) continue
      solid.shaded(
        lump(random.range(0.6, 1.15), 1, 0.3, k).translate(
          i.x + Math.cos(a) * i.r * 0.52,
          i.y + 0.2,
          i.z + Math.sin(a) * i.r * 0.52,
        ),
        "#5a3a7a",
        "#d098b0",
      )
    }
    for (let k = 0; k < 9; k++) {
      const a = random.range(0, 6.3)
      const d = i.r * random.range(0.1, 0.42)
      solid.tube(
        0.45,
        0.45,
        0.05,
        "#3fa87a",
        [i.x + Math.cos(a) * d, i.y + 0.22, i.z + Math.sin(a) * d],
        undefined,
        1,
        9,
      )
      if (k % 2)
        glow.ball(0.17, PINK, [i.x + Math.cos(a) * d, i.y + 0.38, i.z + Math.sin(a) * d], 1.4, 0.8)
    }
    ring(6, 0.76, (x, z, _, k) => tree(pen, x, i.y, z, 1.9, LEAVES[k % 4]))
    if (i.kind === "falls") house(pen, i.x + i.r * 0.5, i.y, i.z - i.r * 0.55, -0.7, 0.8)
  } else if (i.kind === "rocks") {
    tree(pen, i.x, i.y, i.z, i.r * 0.72, tone)
    lantern(pen, [i.x + i.r * 0.5, i.y + 1.6, i.z], AMBER, 1.3)
  }
}

/** Pont suspendu : planches, cordes et lanternes. */
function bridge(pen: Pen, a: Island, b: Island) {
  const { solid, random } = pen
  const from = new Vector3(a.x, a.y, a.z)
  const to = new Vector3(b.x, b.y, b.z)
  const flat = to.clone().sub(from).setY(0).normalize()
  from.addScaledVector(flat, a.r * 0.97)
  to.addScaledVector(flat, -b.r * 0.97)
  const length = from.distanceTo(to)
  const side = new Vector3(-flat.z, 0, flat.x)
  const at = (t: number, s: number, up: number) => {
    const p = from.clone().lerp(to, t).addScaledVector(side, s)
    p.y += up - Math.sin(t * Math.PI) * length * 0.09 + 0.15
    return p
  }
  const turn = Math.atan2(flat.x, flat.z)
  const n = Math.round(length / 0.62)
  for (let k = 0; k <= n; k++) {
    if (random.chance(0.04)) continue
    const p = at(k / n, 0, 0)
    const slope = Math.atan2(to.y - from.y, length) - Math.cos((k / n) * Math.PI) * 0.28
    solid.box([1.7, 0.1, 0.48], random.pick(["#a0605a", "#c08068", "#8a4a5a"]), p.toArray(), [
      -slope,
      turn,
      0,
    ])
  }
  for (const s of [-0.85, 0.85]) {
    const line = (up: number) => Array.from({ length: 9 }, (_, k) => at(k / 8, s, up))
    solid.shaded(branch(line(1.1), 0.05, 0.05, 4, 20), "#ffd0a0", "#ffd0a0")
    solid.shaded(branch(line(0), 0.05, 0.05, 4, 20), "#5a2a4a", "#5a2a4a")
    for (let k = 0; k <= n; k += 3)
      solid.shaded(
        branch([at(k / n, s, 0), at(k / n, s, 1.1)], 0.03, 0.03, 4, 1),
        "#5a2a4a",
        "#ffd0a0",
      )
    for (const t of [0, 1])
      solid.tube(0.13, 0.16, 2.2, "#c0304a", at(t, s, 0.7).toArray(), undefined, 1, 8)
  }
  for (let k = 1; k < length / 4; k++)
    lantern(
      pen,
      at((k * 4) / length, k % 2 ? 0.95 : -0.95, 0.65).toArray(),
      k % 3 ? "#ff8a3a" : PINK,
      0.95,
    )
}

/** Chutes d'eau qui se perdent dans les nuages. */
function falls(time: { value: number }) {
  const material = new ShaderMaterial({
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
    uniforms: { time },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        float fall = pow(1.0 - vUv.y, 0.6);
        float n = noise(vec2(vUv.x * 15.0, fall * 7.0 - time * 2.4)) * 0.6 + noise(vec2(vUv.x * 34.0, fall * 11.0 - time * 3.6)) * 0.4;
        vec3 c = mix(vec3(0.10, 0.42, 0.62), vec3(0.35, 0.80, 0.86), smoothstep(0.38, 0.42, n));
        c = mix(c, vec3(1.0, 0.92, 0.95), smoothstep(0.62, 0.65, n));
        float edge = smoothstep(0.0, 0.1, vUv.x + n * 0.07 - 0.03) * smoothstep(1.0, 0.9, vUv.x - n * 0.07 + 0.03);
        gl_FragColor = vec4(c, edge * smoothstep(0.0, 0.45, vUv.y) * 0.94);
      }`,
  })
  const group = new Group()
  for (const i of ISLANDS) {
    if (i.kind !== "falls" && i.r < 17) continue
    const width = i.kind === "falls" ? 5 : 3.2
    const angle = i.kind === "falls" ? 0 : 0.75
    const high = i.y + 22
    const g = warp(new PlaneGeometry(width, high, 8, 24).translate(0, -high / 2, 0), (p) => {
      // Lame d'eau : elle dépasse le bord puis s'écarte en tombant.
      const t = -p.y / high
      p.z = i.r * 1.02 + Math.sqrt(t) * 1.6 + (1 - (p.x / width) ** 2 * 4) * 0.3
      p.x *= 1 + t * 0.35
      p.y += 0.25
    })
      .rotateY(angle)
      .translate(i.x, i.y, i.z)
    group.add(new Mesh(g, material))
  }
  return group
}

export function createIslands() {
  const object = new Group()
  const pen: Pen = {
    solid: new Batch({ sway: true }),
    glow: new Batch({ sway: true }),
    random: seeded(71),
  }
  const time = { value: 0 }
  ISLANDS.forEach((island, k) => {
    rock(pen, island, k + 1)
    furnish(pen, island, k)
  })
  for (const [a, b] of BRIDGES) bridge(pen, ISLANDS[a], ISLANDS[b])
  // Place du cerisier : dalles, lanternes de pierre, portique
  const { solid, glow, random } = pen
  for (let k = 0; k < 60; k++) {
    const a = k * 2.4
    const d = 5 + 10 * Math.sqrt(k / 60)
    solid.tube(
      random.range(0.5, 0.9),
      random.range(0.5, 0.9),
      0.16,
      random.pick(["#b08ab8", "#9a74a8", "#c8a0b8"]),
      [Math.cos(a) * d, 0.12, Math.sin(a) * d],
      undefined,
      1,
      7,
    )
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 6.28 + 0.39
    const x = Math.cos(a) * 10.5
    const z = Math.sin(a) * 10.5
    solid.box([1, 0.3, 1], "#7a5a8a", [x, 0.2, z])
    solid.tube(0.2, 0.28, 1.4, "#a884b4", [x, 1, z], undefined, 1, 8)
    solid.box([0.9, 0.15, 0.9], "#a884b4", [x, 1.75, z])
    glow.box([0.56, 0.6, 0.56], AMBER, [x, 2.1, z], undefined, 1.6)
    roof(solid, [x, 2.4, z], 1.5, 1.5, 0.55, ["#5a3a7a", "#b088c0"])
  }
  torii(pen, 0, 0, 13, 1.25)

  // Ailes des moulins
  const mills: Group[] = []
  const sail = new Batch()
  for (let k = 0; k < 4; k++) {
    const turn = (k / 4) * Math.PI * 2
    const place = (g: BufferGeometry) => g.rotateZ(turn)
    sail.shaded(place(new BoxGeometry(0.18, 5.4, 0.14).translate(0, 2.7, 0)), "#5a2440", "#a0505a")
    sail.shaded(
      place(new BoxGeometry(1.3, 4.2, 0.05).translate(0.72, 3.1, 0)),
      "#ff8a7a",
      "#ffe6c0",
    )
    for (let j = 0; j < 5; j++)
      sail.shaded(
        place(new BoxGeometry(1.4, 0.08, 0.1).translate(0.72, 1.1 + j, 0)),
        "#5a2440",
        "#5a2440",
      )
  }
  sail.ball(0.4, "#ffc04a", [0, 0, 0.1])
  const sailShape = sail.geometry()
  const matte = painted({ both: true, grain: 1.4 })
  for (const i of ISLANDS)
    if (i.kind === "mill") {
      const wheel = new Group()
      wheel.position.set(i.x, i.y + 8, i.z + 2.6)
      wheel.add(new Mesh(sailShape, matte))
      mills.push(wheel)
      object.add(wheel)
    }

  const bright = glowing()
  object.add(new Mesh(solid.geometry(), matte), new Mesh(glow.geometry(), bright), falls(time))
  return {
    object,
    update(now: number) {
      time.value = now
      mills.forEach((m, k) => {
        m.rotation.z = now * (0.45 + k * 0.12)
      })
    },
  }
}
