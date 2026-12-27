import {
  type BufferAttribute,
  type BufferGeometry,
  CatmullRomCurve3,
  IcosahedronGeometry,
  LatheGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three"
import type { Random } from "./random"

/** Déforme une forme point par point ; les points confondus bougent ensemble. */
export function warp(geometry: BufferGeometry, move: (p: Vector3) => void) {
  const at = geometry.attributes.position as BufferAttribute
  const p = new Vector3()
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i)
    move(p)
    at.setXYZ(i, p.x, p.y, p.z)
  }
  geometry.computeVertexNormals()
  return geometry
}

/** Bruit doux et reproductible, de -1 à 1. */
export const wobble = (p: Vector3, scale: number, seed = 0) =>
  (Math.sin(p.x * scale + seed) +
    Math.sin(p.y * scale * 1.3 + seed * 1.7) +
    Math.sin(p.z * scale * 1.1 + seed * 2.3 + p.x * scale * 0.7)) /
  3

/** Boule bosselée à facettes : rocher, buisson, nuage. */
export function lump(radius: number, detail: number, rough: number, seed: number, squash = 1) {
  return warp(new IcosahedronGeometry(radius, detail), (p) => {
    p.multiplyScalar(1 + wobble(p, 2.4 / radius, seed) * rough)
    p.y *= squash
  })
}

/** Objet tourné : liste de [rayon, hauteur], de bas en haut. */
export const lathe = (profile: [number, number][], sides = 16) =>
  new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    sides,
  )

/** Branche qui s'affine le long d'une courbe. */
export function branch(
  points: Vector3[],
  from: number,
  to: number,
  sides = 6,
  segments = points.length * 3,
) {
  const curve = new CatmullRomCurve3(points)
  const g = new TubeGeometry(curve, segments, 1, sides)
  const at = g.attributes.position as BufferAttribute
  const p = new Vector3()
  const c = new Vector3()
  for (let i = 0; i <= segments; i++) {
    curve.getPointAt(i / segments, c)
    const r = from + (to - from) * (i / segments)
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j
      p.fromBufferAttribute(at, k).sub(c).multiplyScalar(r).add(c)
      at.setXYZ(k, p.x, p.y, p.z)
    }
  }
  return g
}

export type Limb = { points: Vector3[]; from: number; to: number; level: number }

/** Arbre ou corail : des branches qui se divisent. Renvoie aussi les bouts. */
export function grow(
  random: Random,
  o: {
    start: Vector3
    direction: Vector3
    length: number
    radius: number
    levels: number
    split: number
    spread: number
    lift: number
  },
) {
  const limbs: Limb[] = []
  const tips: Vector3[] = []
  const step = (
    start: Vector3,
    direction: Vector3,
    length: number,
    radius: number,
    level: number,
  ) => {
    const points = [start.clone()]
    const d = direction.clone().normalize()
    const at = start.clone()
    for (let i = 0; i < 3; i++) {
      d.x += random.range(-0.22, 0.22)
      d.z += random.range(-0.22, 0.22)
      d.y += o.lift * 0.3
      d.normalize()
      at.addScaledVector(d, length / 3)
      points.push(at.clone())
    }
    limbs.push({ points, from: radius, to: radius * 0.62, level })
    if (level + 1 >= o.levels) {
      tips.push(at.clone())
      return
    }
    const turn = random.range(0, 6.3)
    for (let k = 0; k < o.split; k++) {
      const a = turn + (k / o.split) * Math.PI * 2 + random.range(-0.4, 0.4)
      const next = d
        .clone()
        .add(new Vector3(Math.cos(a) * o.spread, random.range(-0.1, 0.2), Math.sin(a) * o.spread))
      step(at, next, length * random.range(0.62, 0.86), radius * 0.6, level + 1)
    }
  }
  step(o.start, o.direction, o.length, o.radius, 0)
  return { limbs, tips }
}
