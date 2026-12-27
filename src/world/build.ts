import {
  type Box3,
  BoxGeometry,
  type BufferGeometry,
  CatmullRomCurve3,
  Color,
  type ColorRepresentation,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"

export type Vec = readonly [number, number, number]

/** Accumule des formes colorées pour ne dessiner, à la fin, qu'un seul objet. */
export class Batch {
  private parts: BufferGeometry[] = []
  /** Souplesse des formes ajoutées ensuite : ampleur du balancement (m) selon la hauteur. */
  bend?: (y: number) => number
  private hinge?: { pivot: Vec; swing: [number, number, number, number] }

  /** `sway` : décor qui se balance. `joints` : figure articulée. */
  constructor(private moves: { sway?: boolean; joints?: boolean } = {}) {}

  /**
   * Les formes ajoutées ensuite battent autour de `pivot`. `swing` : axe (0 x, 1 y, 2 z),
   * ampleur en radians (0 = rotation sans fin), décalage, vitesse. Sans argument : fixes.
   */
  joint(pivot?: Vec, swing: [number, number, number, number] = [0, 0, 0, 0]) {
    this.hinge = pivot && { pivot, swing }
    return this
  }

  add(
    geometry: BufferGeometry,
    color: ColorRepresentation,
    at: Vec,
    turn: Vec = [0, 0, 0],
    gain = 1,
  ) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry
    part.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...at),
        new Quaternion().setFromEuler(new Euler(...turn)),
        new Vector3(1, 1, 1),
      ),
    )
    const tone = new Color(color).multiplyScalar(gain)
    const count = part.attributes.position.count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) tone.toArray(colors, i * 3)
    return this.push(part, colors)
  }

  /** Forme déjà en place, avec un dégradé du bas vers le haut. */
  shaded(
    geometry: BufferGeometry,
    bottom: ColorRepresentation,
    top: ColorRepresentation,
    gain = 1,
  ) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry
    part.computeBoundingBox()
    const { min, max } = part.boundingBox as Box3
    const from = new Color(bottom).multiplyScalar(gain)
    const to = new Color(top).multiplyScalar(gain)
    const tone = new Color()
    const at = part.attributes.position
    const colors = new Float32Array(at.count * 3)
    for (let i = 0; i < at.count; i++)
      tone.lerpColors(from, to, (at.getY(i) - min.y) / (max.y - min.y || 1)).toArray(colors, i * 3)
    return this.push(part, colors)
  }

  /** Forme déjà en place, coloriée point par point. */
  tinted(geometry: BufferGeometry, tone: (p: Vector3) => ColorRepresentation, gain = 1) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry
    const at = part.attributes.position
    const colors = new Float32Array(at.count * 3)
    const p = new Vector3()
    const c = new Color()
    for (let i = 0; i < at.count; i++)
      c.set(tone(p.fromBufferAttribute(at, i)))
        .multiplyScalar(gain)
        .toArray(colors, i * 3)
    return this.push(part, colors)
  }

  private push(part: BufferGeometry, colors: Float32Array) {
    part.setAttribute("color", new Float32BufferAttribute(colors, 3))
    part.deleteAttribute("uv")
    const at = part.attributes.position
    if (this.moves.sway) {
      const sway = new Float32Array(at.count)
      const { bend } = this
      if (bend) for (let i = 0; i < at.count; i++) sway[i] = bend(at.getY(i))
      part.setAttribute("sway", new Float32BufferAttribute(sway, 1))
    }
    if (this.moves.joints) {
      const pivot = new Float32Array(at.count * 3)
      const swing = new Float32Array(at.count * 4)
      const { hinge } = this
      if (hinge)
        for (let i = 0; i < at.count; i++) {
          pivot.set(hinge.pivot, i * 3)
          swing.set(hinge.swing, i * 4)
        }
      part.setAttribute("pivot", new Float32BufferAttribute(pivot, 3))
      part.setAttribute("swing", new Float32BufferAttribute(swing, 4))
    }
    this.parts.push(part)
    return this
  }

  box(size: Vec, color: ColorRepresentation, at: Vec, turn?: Vec, gain?: number) {
    return this.add(new BoxGeometry(...size), color, at, turn, gain)
  }

  tube(
    top: number,
    bottom: number,
    height: number,
    color: ColorRepresentation,
    at: Vec,
    turn?: Vec,
    gain?: number,
    sides = 10,
  ) {
    return this.add(new CylinderGeometry(top, bottom, height, sides), color, at, turn, gain)
  }

  ball(radius: number, color: ColorRepresentation, at: Vec, gain?: number, squash = 1) {
    // Une petite bille se passe de détails : il y en a des milliers.
    const sides = radius < 0.2 ? 6 : radius < 0.4 ? 10 : 14
    return this.add(
      new SphereGeometry(radius, sides, sides * 0.7).scale(1, squash, 1),
      color,
      at,
      undefined,
      gain,
    )
  }

  /** Câble qui pend entre deux points. */
  cable(from: Vec, to: Vec, sag: number, color: ColorRepresentation, radius = 0.045) {
    const a = new Vector3(...from)
    const b = new Vector3(...to)
    const points = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8
      const p = a.clone().lerp(b, t)
      p.y -= sag * 4 * t * (1 - t)
      return p
    })
    return this.add(new TubeGeometry(new CatmullRomCurve3(points), 14, radius, 4), color, [0, 0, 0])
  }

  geometry() {
    return mergeGeometries(this.parts)
  }
}
