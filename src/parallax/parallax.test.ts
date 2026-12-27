import { Matrix4, Vector3 } from "three"
import { describe, expect, it } from "vitest"
import { OneEuro } from "./filter"
import { cropAround, eyeFromFace, modelDepth, searchCrops } from "./pose"
import { physicalSize, windowProjection } from "./window"

const seen = (eye: Vector3, point: Vector3) =>
  point
    .clone()
    .sub(eye)
    .applyMatrix4(windowProjection(new Matrix4(), eye, 1.2, 0.7, 0.1, 100))

describe("fenêtre", () => {
  it("garde les coins de la vitre dans les coins de l'image, où que soit l'œil", () => {
    for (const eye of [new Vector3(0, 0, 2), new Vector3(0.9, -0.3, 0.7), new Vector3(-2, 1, 3)]) {
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const corner = seen(eye, new Vector3(sx * 0.6, sy * 0.35, 0))
        expect(corner.x).toBeCloseTo(sx, 5)
        expect(corner.y).toBeCloseTo(sy, 5)
      }
    }
  })

  it("découvre la gauche du décor quand on se penche à droite", () => {
    const behind = new Vector3(0, 0, -2)
    expect(seen(new Vector3(0.4, 0, 2), behind).x).toBeGreaterThan(0)
    expect(seen(new Vector3(-0.4, 0, 2), behind).x).toBeLessThan(0)
  })

  it("mesure un écran 16:9 de 55 pouces", () => {
    const px = { width: 3840, height: 2160 }
    expect(physicalSize(55, px, px).width).toBeCloseTo(1.2176, 3)
  })
})

describe("position des yeux", () => {
  const frame = { width: 1280, height: 720 }

  it("ne dépend pas du zoom sur le visage", () => {
    // Même visage : deux fois plus de zoom, donc deux fois plus près pour MediaPipe.
    const wide = eyeFromFace({ x: 300, y: 200 }, 1, { x: 0, y: 0, size: 720 }, frame, 70)
    const tight = eyeFromFace({ x: 300, y: 200 }, 0.5, { x: 100, y: 50, size: 360 }, frame, 70)
    expect(tight.x).toBeCloseTo(wide.x)
    expect(tight.z).toBeCloseTo(wide.z)
  })

  it("met à droite un spectateur vu à gauche de l'image", () => {
    const eye = eyeFromFace({ x: 200, y: 100 }, 1, { x: 0, y: 0, size: 720 }, frame, 70)
    expect(eye.x).toBeGreaterThan(0)
    expect(eye.y).toBeGreaterThan(0)
  })

  it("lit la matrice en colonnes", () => {
    const m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 4, 5, -60, 1]
    expect(modelDepth(m)).toBeCloseTo(0.5653)
  })

  it("cherche dans toute l'image et cadre le visage trouvé", () => {
    for (const crop of searchCrops(frame).slice(1)) {
      expect(crop.x).toBeGreaterThanOrEqual(0)
      expect(crop.x + crop.size).toBeLessThanOrEqual(frame.width)
      expect(crop.y + crop.size).toBeLessThanOrEqual(frame.height)
    }
    const crop = cropAround(
      [
        { x: 100, y: 100 },
        { x: 200, y: 180 },
      ],
      frame,
    )
    expect(crop.x + crop.size / 2).toBe(150)
    expect(crop.size).toBeCloseTo(260)
  })
})

describe("filtre", () => {
  it("calme les tremblements et rattrape un vrai mouvement", () => {
    const filter = new OneEuro()
    let t = 0
    let worst = 0
    for (let i = 0; i < 90; i++) {
      t += 1 / 30
      filter.push(i % 2 ? 0.002 : -0.002, t)
      if (i > 30) worst = Math.max(worst, Math.abs(filter.at(t)))
    }
    expect(worst).toBeLessThan(0.001)
    for (let i = 0; i < 15; i++) {
      t += 1 / 30
      filter.push(0.3, t)
    }
    expect(filter.at(t)).toBeCloseTo(0.3, 1)
  })
})
