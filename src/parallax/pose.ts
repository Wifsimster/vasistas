export type Crop = { x: number; y: number; size: number }
export type Point = { x: number; y: number }
export type Eye = { x: number; y: number; z: number }

/** Champ vertical supposé par MediaPipe pour l'image qu'on lui donne. */
const MODEL_FOV = (63 * Math.PI) / 180
/** Milieu des yeux sur le visage de référence de MediaPipe, en centimètres. */
const EYES = [0, 2.62, 3.47] as const
/** Coins intérieurs et extérieurs des deux yeux. */
export const EYE_LANDMARKS = [33, 133, 362, 263] as const

/** Distance des yeux dans la caméra supposée par MediaPipe, en mètres (matrice en colonnes). */
export function modelDepth(m: ArrayLike<number>) {
  return -(m[2] * EYES[0] + m[6] * EYES[1] + m[10] * EYES[2] + m[14]) / 100
}

/**
 * Position des yeux par rapport à la webcam, en mètres. x va vers la droite du spectateur :
 * l'image de la webcam est vue d'en face, donc inversée.
 */
export function eyeFromFace(
  eyes: Point,
  depth: number,
  crop: Crop,
  frame: { width: number; height: number },
  fovDegrees: number,
): Eye {
  const focal = frame.width / 2 / Math.tan((fovDegrees * Math.PI) / 360)
  const modelFocal = crop.size / 2 / Math.tan(MODEL_FOV / 2)
  const z = (depth * focal) / modelFocal
  return {
    x: (-(eyes.x - frame.width / 2) / focal) * z,
    y: (-(eyes.y - frame.height / 2) / focal) * z,
    z,
  }
}

/** Zone suivante à analyser autour d'un visage trouvé : on zoome, pour voir loin du canapé. */
export function cropAround(points: Point[], frame: { width: number; height: number }): Crop {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const p of points) {
    x0 = Math.min(x0, p.x)
    x1 = Math.max(x1, p.x)
    y0 = Math.min(y0, p.y)
    y1 = Math.max(y1, p.y)
  }
  const size = Math.min(Math.max(x1 - x0, y1 - y0) * 2.6, Math.max(frame.width, frame.height))
  return { x: (x0 + x1) / 2 - size / 2, y: (y0 + y1) / 2 - size / 2, size }
}

/** Zones à parcourir quand aucun visage n'est suivi : l'image entière, puis de plus en plus près. */
export function searchCrops(frame: { width: number; height: number }): Crop[] {
  const { width, height } = frame
  const crops: Crop[] = [{ x: 0, y: (height - width) / 2, size: width }]
  for (const size of [height, height / 2]) {
    const columns = Math.ceil((width / size) * 1.5)
    const rows = size === height ? 1 : 3
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < columns; c++)
        crops.push({
          x: ((width - size) * c) / Math.max(1, columns - 1),
          y: rows === 1 ? 0 : ((height - size) * r) / (rows - 1),
          size,
        })
  }
  return crops
}
