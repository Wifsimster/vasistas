import { type Box, type Cone, Space, type Spot } from "../../world/space"

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(Math.max((v - a) / (b - a), 0), 1)
  return t * t * (3 - 2 * t)
}

/** Milieu du cours d'eau : il serpente du fond de la vallée jusqu'au premier plan. */
export const river = (z: number) => 12 + 13 * Math.sin(z * 0.05 + 0.6) + 4 * Math.sin(z * 0.13)
const bend = (z: number) => (river(z + 0.5) - river(z - 0.5)) / 1
/** Distance au milieu de l'eau, mesurée en travers du courant. */
export const fromRiver = (x: number, z: number) => Math.abs(x - river(z)) / Math.hypot(1, bend(z))
/** Demi-largeur de l'eau. */
export const WATER = 4.7

export const MILL = { x: -15, z: 0, height: 15, bottom: 4.4, top: 2.9 }
export const BRIDGE = { z: 24, x: river(24), half: 8.5, width: 4.4, deck: 4.1 }
export const WATERMILL = { x: river(-16) + 8.2, z: -16 }
export const FARM = { x: 45, z: 6 }
export const BALLOON = { x: 30, y: 27, z: -46 }

/** Relief de la vallée. L'eau est en y = 0. */
export function height(x: number, z: number) {
  const r = Math.hypot(x, z)
  let h = 1.7 + 0.9 * (Math.sin(x * 0.055 + 1) * Math.cos(z * 0.048) + 0.6)
  h += 4.6 * Math.exp(-((x - MILL.x) ** 2 + (z - MILL.z) ** 2) / 210)
  h += smooth(62, 125, r) * (9 + 6 * Math.sin(x * 0.045) * Math.sin(z * 0.04 + 1))
  // La cour de la ferme est plate.
  h += (2.4 - h) * smooth(20, 13, Math.hypot(x - FARM.x, z - FARM.z))
  const bank = smooth(WATER - 1.6, WATER + 4.6 + smooth(60, 120, r) * 30, fromRiver(x, z))
  return -1.5 + (h + 1.5) * bank
}

/** Chemin de terre : de la ferme au moulin, par le pont. */
export const PATH: [number, number][] = [
  [FARM.x - 6, FARM.z + 7],
  [34, 22],
  [BRIDGE.x + 11, BRIDGE.z],
  [BRIDGE.x, BRIDGE.z],
  [BRIDGE.x - 11, BRIDGE.z],
  [-4, 18],
  [-10, 9],
  [MILL.x + 0.6, MILL.z + 5.4],
]
export function fromPath(x: number, z: number) {
  let least = Infinity
  for (let i = 1; i < PATH.length; i++) {
    const [ax, az] = PATH[i - 1]
    const [bx, bz] = PATH[i]
    const t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)
    const k = Math.min(Math.max(t, 0), 1)
    least = Math.min(least, Math.hypot(x - ax - (bx - ax) * k, z - az - (bz - az) * k))
  }
  return least
}

/** Champs de blé : milieu, largeur, profondeur et sens des rangs. */
export const FIELDS = [
  { x: -27, z: 42, w: 42, d: 34, turn: 0.18 },
  { x: 42, z: 48, w: 36, d: 34, turn: -0.22 },
  { x: -50, z: -4, w: 36, d: 38, turn: 0.35 },
  { x: -24, z: -44, w: 36, d: 34, turn: -0.12 },
  { x: 46, z: -32, w: 36, d: 32, turn: 0.2 },
]
/** Ce point est-il semé ? Le blé évite l'eau, le chemin, le moulin et la ferme. */
export function wheatAt(x: number, z: number) {
  if (fromRiver(x, z) < WATER + 4.2 || fromPath(x, z) < 2.4) return false
  if (Math.hypot(x - MILL.x, z - MILL.z) < 11) return false
  if (Math.hypot(x - FARM.x, z - FARM.z) < 20) return false
  if (Math.hypot(x - WATERMILL.x, z - WATERMILL.z) < 9) return false
  return FIELDS.some((f) => {
    const cos = Math.cos(f.turn)
    const sin = Math.sin(f.turn)
    const u = (x - f.x) * cos - (z - f.z) * sin
    const v = (x - f.x) * sin + (z - f.z) * cos
    return Math.abs(u) < f.w / 2 && Math.abs(v) < f.d / 2
  })
}

export type Tree = { x: number; z: number; size: number; kind: "oak" | "poplar" | "willow" }
const beside = (z: number, side: number, off: number) => river(z) + side * off
export const TREES: Tree[] = [
  { x: -2, z: 42, size: 1, kind: "oak" },
  { x: 25, z: 34, size: 1.15, kind: "oak" },
  { x: -34, z: 18, size: 1.35, kind: "oak" },
  { x: 64, z: 22, size: 1.3, kind: "oak" },
  { x: 62, z: -10, size: 1.2, kind: "oak" },
  { x: -38, z: -28, size: 1.2, kind: "oak" },
  { x: -62, z: 26, size: 1.4, kind: "oak" },
  { x: 24, z: -58, size: 1.3, kind: "oak" },
  { x: beside(4, -1, 9.5), z: 4, size: 1, kind: "willow" },
  { x: beside(-38, -1, 9), z: -38, size: 1.15, kind: "willow" },
  { x: beside(58, 1, 10), z: 58, size: 1.05, kind: "willow" },
  { x: beside(-62, 1, 10), z: -62, size: 1.2, kind: "willow" },
  ...Array.from(
    { length: 7 },
    (_, i): Tree => ({
      x: -72 + i * 5.5,
      z: -30 - i * 5,
      size: 1 + ((i * 7) % 3) * 0.1,
      kind: "poplar",
    }),
  ),
  ...Array.from(
    { length: 6 },
    (_, i): Tree => ({
      x: 66 + Math.sin(i) * 1.2,
      z: -48 + i * 7,
      size: 1.05 + ((i * 5) % 3) * 0.1,
      kind: "poplar",
    }),
  ),
]

export const BUILDINGS = {
  house: { x: FARM.x + 2, z: FARM.z - 5, w: 11, d: 7, wall: 4.6, roof: 4 },
  barn: { x: FARM.x + 11, z: FARM.z + 7, w: 8, d: 11, wall: 5, roof: 4.2 },
  mill: { x: WATERMILL.x, z: WATERMILL.z, w: 7, d: 9, wall: 5.6, roof: 3.8 },
}
export const SILO = { x: FARM.x - 8, z: FARM.z - 6, height: 9, r: 2.2 }
export const SCARECROW = { x: 35, z: 44 }

const over = (x: number, z: number, up: number, hint: string): Spot => ({
  x,
  y: Math.max(height(x, z), 0) + up,
  z,
  hint,
})

const SPOTS: Spot[] = [
  { x: river(46), y: 2.2, z: 46, hint: "Droit devant, au ras de l'eau" },
  { x: BRIDGE.x, y: 1.5, z: BRIDGE.z, hint: "Sous le pont" },
  over(-30, 40, 1.9, "Au milieu des blés, à gauche"),
  over(SCARECROW.x + 0.6, SCARECROW.z - 3.4, 2, "Derrière l'épouvantail"),
  over(MILL.x - 1, MILL.z - 9, 3.4, "Derrière le grand moulin"),
  { x: WATERMILL.x + 7, y: 4.6, z: WATERMILL.z - 3, hint: "Derrière le moulin à eau" },
  over(FARM.x + 3, FARM.z + 5, 2.2, "Dans la cour de la ferme"),
  { x: SILO.x, y: 15, z: SILO.z, hint: "Au-dessus du silo" },
  over(-51, -40, 6, "Dans l'allée de peupliers"),
  over(river(-50), -50, 2.2, "En remontant le cours d'eau, vers le fond"),
  { x: BALLOON.x, y: BALLOON.y - 9, z: BALLOON.z, hint: "Sous la montgolfière" },
  {
    x: MILL.x,
    y: height(MILL.x, MILL.z) + MILL.height + 11,
    z: MILL.z,
    hint: "Tout en haut, au-dessus du grand moulin",
  },
]

const block = (b: { x: number; z: number; w: number; d: number; wall: number }): Box[] => {
  const y = Math.max(height(b.x, b.z), 0)
  return [
    { min: [b.x - b.w / 2, y - 3, b.z - b.d / 2], max: [b.x + b.w / 2, y + b.wall, b.z + b.d / 2] },
  ]
}
/** Toit à deux pans, en marches invisibles. */
const slopes = (b: (typeof BUILDINGS)["house"], along: "x" | "z"): Box[] => {
  const y = Math.max(height(b.x, b.z), 0) + b.wall
  return [0, 1, 2].map((i) => {
    const k = 1 - (i + 0.5) / 3
    const w = (b.w / 2) * (along === "x" ? 1 : k)
    const d = (b.d / 2) * (along === "z" ? 1 : k)
    return {
      min: [b.x - w, y, b.z - d],
      max: [b.x + w, y + (b.roof * (i + 1)) / 3, b.z + d],
    }
  })
}

const millFoot = height(MILL.x, MILL.z)
export const SPACE = new Space(
  { x: 1, y: 7.5, z: 68 },
  SPOTS,
  [
    ...block(BUILDINGS.house),
    ...slopes(BUILDINGS.house, "x"),
    ...block(BUILDINGS.barn),
    ...slopes(BUILDINGS.barn, "z"),
    ...block(BUILDINGS.mill),
    ...slopes(BUILDINGS.mill, "z"),
    // Tablier du pont : on passe dessous.
    {
      min: [BRIDGE.x - BRIDGE.half, BRIDGE.deck - 0.7, BRIDGE.z - BRIDGE.width / 2],
      max: [BRIDGE.x + BRIDGE.half, BRIDGE.deck + 0.9, BRIDGE.z + BRIDGE.width / 2],
    },
  ],
  [
    {
      x: MILL.x,
      z: MILL.z,
      y0: millFoot - 2,
      y1: millFoot + MILL.height + 3.5,
      bottom: MILL.bottom,
      top: MILL.top - 0.6,
    },
    {
      x: SILO.x,
      z: SILO.z,
      y0: 0,
      y1: 2.4 + SILO.height + 1.8,
      bottom: SILO.r,
      top: SILO.r * 0.8,
    },
    ...TREES.flatMap((t): Cone[] => {
      const y = height(t.x, t.z)
      if (t.kind === "poplar")
        return [{ x: t.x, z: t.z, y0: y, y1: y + 13 * t.size, bottom: 1.5 * t.size, top: 0.4 }]
      return [
        { x: t.x, z: t.z, y0: y, y1: y + 4 * t.size, bottom: 0.7 * t.size, top: 0.6 * t.size },
        {
          x: t.x,
          z: t.z,
          y0: y + 4 * t.size,
          y1: y + 9.4 * t.size,
          bottom: 3 * t.size,
          top: 1.8 * t.size,
        },
      ]
    }),
  ],
  88,
  46,
  (x, z) => Math.max(height(x, z), 0),
)
