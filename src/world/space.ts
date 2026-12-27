import type { Vector3 } from "three"

export type Point = { x: number; y: number; z: number }
/** `hint` : où chercher, montré avec le bouton X. */
export type Spot = Point & { hint: string }
export type Box = { min: [number, number, number]; max: [number, number, number] }
/** Cylindre ou cône vertical : rayon `bottom` en y0, `top` en y1. */
export type Cone = { x: number; z: number; y0: number; y1: number; bottom: number; top: number }

export const PLAYER_RADIUS = 0.75

/** Ce qui arrête la lanterne et la vitre dans un monde. Distances en mètres, y vers le haut. */
export class Space {
  constructor(
    readonly start: Point,
    readonly spots: Spot[],
    private boxes: Box[],
    private cones: Cone[],
    readonly limit: number,
    readonly ceiling: number,
    readonly ground: (x: number, z: number) => number,
  ) {}

  inside(p: Point, margin = 0) {
    if (p.y < this.ground(p.x, p.z) + margin) return true
    for (const { min, max } of this.boxes)
      if (
        p.x > min[0] - margin &&
        p.x < max[0] + margin &&
        p.y > min[1] - margin &&
        p.y < max[1] + margin &&
        p.z > min[2] - margin &&
        p.z < max[2] + margin
      )
        return true
    for (const c of this.cones) {
      if (p.y <= c.y0 - margin || p.y >= c.y1 + margin) continue
      if (Math.hypot(p.x - c.x, p.z - c.z) < radiusAt(c, p.y) + margin) return true
    }
    return false
  }

  /** Repousse une sphère hors des obstacles et des limites du monde. */
  collide(p: Point, r = PLAYER_RADIUS) {
    for (const { min, max } of this.boxes) {
      const out = [
        [p.x - min[0] + r, max[0] + r - p.x],
        [p.y - min[1] + r, max[1] + r - p.y],
        [p.z - min[2] + r, max[2] + r - p.z],
      ]
      if (out.some(([a, b]) => a <= 0 || b <= 0)) continue
      const push = out.map(([a, b]) => (a < b ? -a : b))
      const axis = push.reduce((best, d, i) => (Math.abs(d) < Math.abs(push[best]) ? i : best), 0)
      if (axis === 0) p.x += push[0]
      else if (axis === 1) p.y += push[1]
      else p.z += push[2]
    }
    for (const c of this.cones) {
      if (p.y <= c.y0 - r || p.y >= c.y1 + r) continue
      const distance = Math.hypot(p.x - c.x, p.z - c.z)
      const aside = radiusAt(c, p.y) + r - distance
      if (aside <= 0) continue
      const above = c.y1 + r - p.y
      if (above < aside) p.y += above
      else {
        const k = distance > 0.001 ? aside / distance : 0
        p.x += k ? (p.x - c.x) * k : aside
        p.z += (p.z - c.z) * k
      }
    }
    const far = Math.hypot(p.x, p.z) / this.limit
    if (far > 1) {
      p.x /= far
      p.z /= far
    }
    p.y = Math.min(Math.max(p.y, this.ground(p.x, p.z) + r), this.ceiling)
  }

  /** Part libre du segment, de 0 à 1, avant de toucher un obstacle. */
  clearance(from: Vector3, to: Vector3, margin = 0.3) {
    const steps = Math.ceil(from.distanceTo(to) / 0.3)
    const p = from.clone()
    for (let i = 1; i <= steps; i++) {
      p.lerpVectors(from, to, i / steps)
      if (this.inside(p, margin)) return (i - 1) / steps
    }
    return 1
  }
}

function radiusAt(c: Cone, y: number) {
  const t = Math.min(Math.max((y - c.y0) / (c.y1 - c.y0), 0), 1)
  return c.bottom + (c.top - c.bottom) * t
}
