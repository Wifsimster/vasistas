import { Vector3 } from "three"
import { describe, expect, it } from "vitest"
import { Space } from "../world/space"
import { stick } from "./input"

describe("manette", () => {
  it("ignore un stick au repos et atteint le maximum au bord", () => {
    expect(stick(0.1, -0.08)).toEqual([0, 0])
    expect(stick(0, 1)).toEqual([0, 1])
    expect(Math.hypot(...stick(0.8, 0.8))).toBeCloseTo(1)
  })
})

describe("vitre", () => {
  const space = new Space(
    { x: 0, y: 0, z: 0 },
    [],
    [{ min: [-1, -1, 4], max: [1, 1, 6] }],
    [{ x: 10, z: 0, y0: -5, y1: 5, bottom: 2, top: 2 }],
    50,
    50,
    () => -10,
  )
  it("s'arrête au premier mur, droit ou rond", () => {
    const from = new Vector3()
    expect(space.clearance(from, new Vector3(0, 0, 3), 0)).toBe(1)
    expect(space.clearance(from, new Vector3(0, 0, 10), 0) * 10).toBeCloseTo(4, 0)
    expect(space.clearance(from, new Vector3(16, 0, 0), 0) * 16).toBeCloseTo(8, 0)
  })
})
