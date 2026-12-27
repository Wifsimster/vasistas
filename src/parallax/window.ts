import type { Matrix4, PerspectiveCamera, Vector3 } from "three"

/**
 * Projection d'une fenêtre : l'écran est un rectangle centré en (0,0,0) dans le plan z = 0,
 * l'œil est devant (z > 0) et le monde derrière (z < 0). Les bords du rectangle tombent
 * toujours sur les bords de l'image, où que soit l'œil.
 */
export function windowProjection(
  out: Matrix4,
  eye: Vector3,
  width: number,
  height: number,
  near: number,
  far: number,
) {
  const k = near / eye.z
  return out.makePerspective(
    (-width / 2 - eye.x) * k,
    (width / 2 - eye.x) * k,
    (height / 2 - eye.y) * k,
    (-height / 2 - eye.y) * k,
    near,
    far,
  )
}

/** Place la caméra à l'œil, dans le repère de la vitre. La vitre sert de plan de coupe. */
export function lookThroughWindow(
  camera: PerspectiveCamera,
  eye: Vector3,
  width: number,
  height: number,
  depth: number,
) {
  camera.position.copy(eye)
  camera.quaternion.identity()
  camera.near = eye.z
  camera.far = eye.z + depth
  windowProjection(camera.projectionMatrix, eye, width, height, camera.near, camera.far)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}

/** Taille réelle de la surface affichée, en mètres, d'après la diagonale de l'écran. */
export function physicalSize(
  diagonalInches: number,
  screenPx: { width: number; height: number },
  viewPx: { width: number; height: number },
) {
  const perPx = (diagonalInches * 0.0254) / Math.hypot(screenPx.width, screenPx.height)
  return { width: viewPx.width * perPx, height: viewPx.height * perPx }
}
