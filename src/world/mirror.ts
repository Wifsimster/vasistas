import {
  HalfFloatType,
  Matrix4,
  type Object3D,
  PerspectiveCamera,
  type Scene,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three"

const FLIP = new Matrix4().makeScale(1, -1, 1)
const FLIP_X = new Matrix4().makeScale(-1, 1, 1)

/** Reflet du monde dans un sol plat en y = 0, vu par la même fenêtre. */
export class Mirror {
  readonly target = new WebGLRenderTarget(1, 1, { type: HalfFloatType })
  /** Point du monde → place dans l'image du reflet. */
  readonly matrix = new Matrix4()
  private camera = new PerspectiveCamera()
  private size = new Vector2()

  constructor(private hidden: Object3D[]) {}

  render(gl: WebGLRenderer, scene: Scene, from: PerspectiveCamera) {
    gl.getDrawingBufferSize(this.size).multiplyScalar(0.5).floor()
    if (this.size.x !== this.target.width || this.size.y !== this.target.height)
      this.target.setSize(this.size.x, this.size.y)
    const camera = this.camera
    // Le miroir retourne l'image : on la retourne une seconde fois en x, dans la caméra et dans
    // sa projection, pour garder les faces du bon côté.
    camera.matrixAutoUpdate = false
    camera.matrixWorldAutoUpdate = false
    camera.matrixWorld.copy(from.matrixWorld).premultiply(FLIP).multiply(FLIP_X)
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
    camera.near = from.near
    camera.far = from.far
    camera.projectionMatrix.copy(from.projectionMatrix)
    camera.projectionMatrix.elements[8] *= -1
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    this.matrix
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse)
    const shown = this.hidden.map((o) => o.visible)
    for (const o of this.hidden) o.visible = false
    gl.setRenderTarget(this.target)
    gl.clear()
    gl.render(scene, camera)
    this.hidden.forEach((o, i) => {
      o.visible = shown[i]
    })
  }
}
