import { seeded } from "../../world/random"
import { type Box, Space, type Spot } from "../../world/space"

/** Plan de la ville, en mètres : x à droite, y en haut, z vers le joueur. Le sapin est en (0,0). */
export type Building = {
  x: number
  z: number
  width: number
  depth: number
  height: number
  style: number
  tint: number
}

export const TREE = { radius: 6.4, height: 23 }
export const TRAIN = { z: -44, y: 9.2, width: 4 }

const BLOCKS = [
  { from: 13, to: 41 },
  { from: 47, to: 75 },
]

function buildings(): Building[] {
  const random = seeded(2712)
  const list: Building[] = []
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      for (const [ix, bx] of BLOCKS.entries())
        for (const [iz, bz] of BLOCKS.entries()) {
          // Trois bâtiments par trois, séparés de ruelles où l'on peut se glisser.
          const xs = split(bx.from, bx.to, random.range(0.38, 0.6))
          const zs = split(bz.from, bz.to, random.range(0.4, 0.6))
          for (const [x0, x1] of xs)
            for (const [z0, z1] of zs) {
              const back = ix + iz
              const floors = Math.round(random.range(3, 6) + back * 1.6 + (sz < 0 ? 1.2 : 0))
              list.push({
                x: (sx * (x0 + x1)) / 2,
                z: (sz * (z0 + z1)) / 2,
                width: x1 - x0,
                depth: z1 - z0,
                height: 4 + floors * 3,
                style: Math.floor(random.next() * 4),
                tint: random.next(),
              })
            }
        }
  return list
}

function split(from: number, to: number, at: number): [number, number][] {
  const middle = from + (to - from) * at
  return [
    [from, middle - 1.6],
    [middle + 1.6, to],
  ]
}

export const BUILDINGS = buildings()

const SOLIDS: Box[] = [
  ...BUILDINGS.map(
    (b): Box => ({
      min: [b.x - b.width / 2, -50, b.z - b.depth / 2],
      max: [b.x + b.width / 2, b.height + 0.3, b.z + b.depth / 2],
    }),
  ),
  {
    min: [-120, TRAIN.y - 1, TRAIN.z - TRAIN.width / 2],
    max: [120, TRAIN.y + 0.4, TRAIN.z + TRAIN.width / 2],
  },
]

const at = (sx: number, sz: number, inner: "near" | "far" = "near") =>
  BUILDINGS.filter((b) => Math.sign(b.x) === sx && Math.sign(b.z) === sz).sort(
    (a, b) => (Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)) * (inner === "near" ? 1 : -1),
  )[0]

const roof = (b: Building, hint: string): Spot => ({ x: b.x, y: b.height + 2.4, z: b.z, hint })

/** Ruelle entre les bâtiments d'un pâté : à mi-chemin, là où passe la coupure en x. */
function alley(sx: number, sz: number, y: number, hint: string): Spot {
  const near = at(sx, sz)
  return { x: sx * (Math.abs(near.x) + near.width / 2 + 1.6), y, z: near.z, hint }
}

/** Les douze étoiles du sapin. */
const STARS: Spot[] = [
  { x: 0, y: 5, z: 36, hint: "Droit devant, au milieu de l'avenue" },
  { x: -10.6, y: 3, z: 24, hint: "Au bord du trottoir, côté gauche" },
  roof(at(1, 1), "Sur un toit, à droite du sapin"),
  alley(-1, 1, 4, "Dans une ruelle, à gauche du sapin"),
  { x: 0, y: 4, z: TRAIN.z, hint: "Sous la voie ferrée" },
  alley(1, -1, 7, "Dans une ruelle, derrière le sapin"),
  roof(at(-1, -1), "Sur un toit, derrière le sapin"),
  { x: 44, y: 3, z: 26, hint: "Dans la rue étroite, à l'est" },
  { x: -44, y: 6, z: -20, hint: "Dans la rue étroite, à l'ouest" },
  roof(at(-1, 1, "far"), "Tout au bout de la ville, sur un toit"),
  { x: 60, y: 16, z: 0, hint: "Haut dans le ciel, à l'est" },
  { x: 0, y: 34, z: -12, hint: "Au-dessus du sapin, près de la baleine" },
]

export const SPACE = new Space(
  { x: 0, y: 7, z: 62 },
  STARS,
  SOLIDS,
  [
    { x: 0, z: 0, y0: -1, y1: 2, bottom: TREE.radius, top: TREE.radius },
    { x: 0, z: 0, y0: 2, y1: TREE.height, bottom: TREE.radius, top: 0 },
  ],
  104,
  42,
  () => 0,
)
