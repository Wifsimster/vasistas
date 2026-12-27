import { seeded } from "../../world/random"
import { type Cone, Space, type Spot } from "../../world/space"

/** Fond marin : dunes douces, creusées autour du phare. */
export function seabed(x: number, z: number) {
  const d = Math.hypot(x, z)
  const dunes =
    Math.sin(x * 0.07 + 1) * 1.6 +
    Math.sin(z * 0.09 - x * 0.03) * 1.5 +
    Math.sin((x + z) * 0.19) * 0.45
  // Le fond remonte en crête tout autour : le monde a un bord naturel.
  const ridge = 11 + Math.sin(x * 0.11) * 4 + Math.sin(z * 0.13 + 2) * 4
  const rim = ridge * (1 - Math.exp(-((Math.max(0, d - 82) / 14) ** 2)))
  return dunes * Math.min(1, Math.max(0, (d - 9) / 16)) + rim
}

export const LIGHTHOUSE = { radius: 3.4, height: 25 }
/** Épave couchée sur le sable : on traverse sa coque. */
export const WRECK = { x: -40, z: -8, length: 34, width: 11, turn: 0.35 }
export const CHIMNEYS = [
  { x: 40, z: -34, r: 5.2, h: 17 },
  { x: 48, z: -26, r: 3.4, h: 11 },
  { x: 35, z: -44, r: 3.6, h: 13 },
]
/** Portique de colonnes : une rue engloutie, vers le phare. */
export const COLUMNS = [16, 26, 36, 46].flatMap((z) =>
  [-1, 1].map((s) => ({ x: s * 8, z, h: s > 0 && z === 36 ? 4 : 11 })),
)
export const KELP = { x: 36, z: 34, r: 17 }

function towers() {
  const random = seeded(61)
  const list: { x: number; z: number; r: number; h: number; kind: number }[] = []
  for (let i = 0; list.length < 26 && i < 900; i++) {
    const a = random.range(0, Math.PI * 2)
    const d = random.range(17, 76)
    const x = Math.cos(a) * d
    const z = Math.sin(a) * d
    const r = random.range(1.6, 3.8)
    const near = (px: number, pz: number, gap: number) => Math.hypot(px - x, pz - z) < gap + r
    if (Math.abs(x) < 13 && z > 0) continue
    if (
      near(WRECK.x, WRECK.z, 21) ||
      near(KELP.x, KELP.z, 15) ||
      CHIMNEYS.some((c) => near(c.x, c.z, c.r + 4))
    )
      continue
    if (list.some((t) => near(t.x, t.z, t.r + 3))) continue
    list.push({ x, z, r, h: random.range(5, 17), kind: list.length % 3 })
  }
  return list
}

/** Grands coraux, qu'il faut contourner. */
export const TOWERS = towers()

const over = (x: number, z: number, up: number, hint: string): Spot => ({
  x,
  y: seabed(x, z) + up,
  z,
  hint,
})
const wreck = (along: number, up: number, hint: string): Spot =>
  over(WRECK.x + Math.cos(WRECK.turn) * along, WRECK.z - Math.sin(WRECK.turn) * along, up, hint)
const farthest = [...TOWERS].sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z))
const tallest = [...TOWERS].sort((a, b) => b.h - a.h)[0]

const SPOTS: Spot[] = [
  over(0, 40, 4.5, "Droit devant, entre les colonnes"),
  over(-13, 27, 3, "Derrière la colonnade, à gauche"),
  wreck(4, 3.4, "Dans le ventre de l'épave"),
  wreck(-21, 3, "Derrière la poupe de l'épave"),
  {
    x: CHIMNEYS[0].x,
    y: CHIMNEYS[0].h + 3.6,
    z: CHIMNEYS[0].z,
    hint: "Au-dessus de la plus grande cheminée",
  },
  over(41, -40, 2.4, "Au pied des cheminées, entre les trois"),
  over(KELP.x, KELP.z, 5, "Au cœur de la forêt d'algues"),
  over(KELP.x + 12, KELP.z + 14, 13, "En haut des algues, vers le bord"),
  {
    x: tallest.x,
    y: seabed(tallest.x, tallest.z) + tallest.h + 2.6,
    z: tallest.z,
    hint: "Au sommet du plus haut corail",
  },
  over(farthest[0].x * 1.09, farthest[0].z * 1.09, 3, "Loin du phare, derrière un corail"),
  over(0, -26, 3, "Dans l'ombre, derrière le phare"),
  { x: 14, y: 36, z: 10, hint: "Très haut, près de la surface" },
]

export const SPACE = new Space(
  { x: 0, y: 8, z: 62 },
  SPOTS,
  [],
  [
    { x: 0, z: 0, y0: -4, y1: 2.6, bottom: 8.4, top: 6.4 },
    {
      x: 0,
      z: 0,
      y0: 2,
      y1: LIGHTHOUSE.height + 5,
      bottom: LIGHTHOUSE.radius + 0.5,
      top: LIGHTHOUSE.radius - 0.6,
    },
    ...CHIMNEYS.map(
      (c): Cone => ({ x: c.x, z: c.z, y0: -6, y1: c.h, bottom: c.r, top: c.r * 0.42 }),
    ),
    ...COLUMNS.map((c): Cone => ({ x: c.x, z: c.z, y0: -5, y1: c.h, bottom: 1, top: 1 })),
    ...TOWERS.map((t): Cone => {
      const y = seabed(t.x, t.z)
      return {
        x: t.x,
        z: t.z,
        y0: y - 4,
        y1: y + t.h,
        bottom: t.r * 0.8,
        top: t.r * (t.kind === 1 ? 0.9 : 0.45),
      }
    }),
  ],
  92,
  42,
  seabed,
)
