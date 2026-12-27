import { describe, expect, it } from "vitest"
import { PLAYER_RADIUS, type Space } from "../world/space"
import { SPACE as ABYSSES } from "./abysses/plan"
import { SPACE as ARCHIPEL } from "./archipel/plan"
import { SPACE as CAMPAGNE } from "./campagne/plan"
import { BUILDINGS, SPACE as NEIGES } from "./neiges/plan"

const spaces: [string, Space][] = [
  ["neiges", NEIGES],
  ["abysses", ABYSSES],
  ["archipel", ARCHIPEL],
  ["campagne", CAMPAGNE],
]

describe.each(spaces)("monde %s", (_, space) => {
  it("pose les douze objets, et le départ, là où la lanterne peut aller", () => {
    expect(space.spots).toHaveLength(12)
    for (const spot of [...space.spots, space.start]) {
      const p = { x: spot.x, y: spot.y, z: spot.z }
      space.collide(p)
      expect(
        Math.hypot(p.x - spot.x, p.y - spot.y, p.z - spot.z),
        JSON.stringify(spot),
      ).toBeLessThan(0.01)
    }
  })

  it("ne laisse aucun objet collé à un autre ni au départ", () => {
    const all = [...space.spots, space.start]
    for (const a of all)
      for (const b of all)
        if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeGreaterThan(8)
  })

  it("garde la lanterne hors des obstacles", () => {
    let stuck = 0
    for (let i = 0; i < 3000; i++) {
      const p = {
        x: Math.sin(i * 12.9) * 78,
        y:
          space.ground(0, 0) + ((Math.sin(i * 7.3) + 1) / 2) * (space.ceiling - space.ground(0, 0)),
        z: Math.sin(i * 3.7) * 78,
      }
      for (let n = 0; n < 12; n++) space.collide(p)
      if (space.inside(p, PLAYER_RADIUS * 0.5)) stuck++
    }
    // Quelques départs au cœur d'un massif d'obstacles : la lanterne, elle, n'y entre jamais.
    expect(stuck).toBeLessThan(15)
  })
})

it("laisse un passage entre les bâtiments", () => {
  for (const a of BUILDINGS)
    for (const b of BUILDINGS) {
      if (a === b) continue
      const gapX = Math.abs(a.x - b.x) - (a.width + b.width) / 2
      const gapZ = Math.abs(a.z - b.z) - (a.depth + b.depth) / 2
      expect(Math.max(gapX, gapZ)).toBeGreaterThan(PLAYER_RADIUS * 2)
    }
})
