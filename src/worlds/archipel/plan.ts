import { type Cone, Space, type Spot } from "../../world/space"

export type Island = {
  x: number
  /** Hauteur du sol. */
  y: number
  z: number
  r: number
  kind:
    | "cherry"
    | "mill"
    | "shrine"
    | "village"
    | "pagoda"
    | "falls"
    | "bamboo"
    | "observatory"
    | "rocks"
    | "pond"
}

export const ISLANDS: Island[] = [
  { x: 0, y: 0, z: 0, r: 17, kind: "cherry" },
  { x: -22, y: -3, z: 36, r: 9, kind: "village" },
  { x: 24, y: 3, z: 31, r: 9.5, kind: "mill" },
  { x: -42, y: 5, z: 4, r: 11, kind: "pagoda" },
  { x: 44, y: -4, z: -2, r: 11, kind: "falls" },
  { x: -28, y: -7, z: -36, r: 10, kind: "bamboo" },
  { x: 22, y: 8, z: -40, r: 10, kind: "shrine" },
  { x: -66, y: 14, z: -30, r: 8, kind: "observatory" },
  { x: 66, y: 11, z: 28, r: 8, kind: "mill" },
  { x: -58, y: -9, z: 40, r: 8, kind: "pond" },
  { x: 58, y: 16, z: -46, r: 7, kind: "village" },
  { x: 0, y: 19, z: -70, r: 8, kind: "pagoda" },
  { x: 6, y: -12, z: 44, r: 4, kind: "rocks" },
  { x: -10, y: 13, z: -30, r: 4, kind: "rocks" },
  { x: 38, y: 17, z: 8, r: 3.6, kind: "rocks" },
  { x: -36, y: 19, z: 28, r: 4, kind: "rocks" },
]

/** Ponts suspendus : numéros des deux îles. */
export const BRIDGES: [number, number][] = [
  [0, 1],
  [0, 2],
  [0, 3],
  [0, 4],
  [3, 5],
  [4, 6],
  [1, 9],
  [3, 7],
  [6, 11],
  [2, 8],
]

export const TREE = { trunk: 2, height: 24 }
export const CLOUDS = -21

const on = (i: number, up: number, hint: string, dx = 0, dz = 0): Spot => {
  const { x, y, z } = ISLANDS[i]
  return { x: x + dx, y: y + up, z: z + dz, hint }
}

const SPOTS: Spot[] = [
  { x: 0, y: 5, z: 38, hint: "Droit devant, entre deux îles" },
  on(1, 1.8, "Au village, derrière les maisons", -6.5, -4),
  on(2, 4.5, "Derrière le moulin", 0, -9.5),
  { x: -9, y: -15, z: 3, hint: "Sous l'île du grand cerisier" },
  on(3, 22, "Au-dessus de la pagode"),
  on(4, -9, "Derrière la cascade, sous l'île", 0, 9.4),
  on(5, 3, "Au cœur des bambous"),
  on(6, 3, "Sous le portique du sanctuaire", 0, 4.5),
  on(7, 9.5, "Au-dessus de l'observatoire"),
  on(9, 2.2, "Sur l'étang, à l'ouest"),
  on(10, 1.8, "Dans le hameau le plus haut, à l'est", 4.8, 2.6),
  { x: 0, y: 33, z: -8, hint: "Tout en haut, au-dessus du cerisier" },
]

export const SPACE = new Space(
  { x: 0, y: 7, z: 66 },
  SPOTS,
  [],
  [
    ...ISLANDS.flatMap((i): Cone[] => [
      { x: i.x, z: i.z, y0: i.y - 2, y1: i.y, bottom: i.r * 0.92, top: i.r },
      { x: i.x, z: i.z, y0: i.y - i.r * 1.35, y1: i.y - 2, bottom: 0.4, top: i.r * 0.92 },
    ]),
    { x: 0, z: 0, y0: 0, y1: 11, bottom: 3, top: TREE.trunk },
    ...ISLANDS.flatMap((i): Cone[] => {
      if (i.kind === "pagoda")
        return [{ x: i.x, z: i.z, y0: i.y, y1: i.y + 17, bottom: 4.6, top: 2.6 }]
      if (i.kind === "mill") return [{ x: i.x, z: i.z, y0: i.y, y1: i.y + 11, bottom: 2.9, top: 2 }]
      if (i.kind === "observatory")
        return [{ x: i.x, z: i.z, y0: i.y, y1: i.y + 7, bottom: 3.6, top: 2.6 }]
      return []
    }),
  ],
  96,
  44,
  () => CLOUDS + 3,
)
