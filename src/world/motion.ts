import {
  type BufferGeometry,
  Color,
  InstancedMesh,
  type Material,
  MeshBasicMaterial,
  Object3D,
} from "three"

/** Temps du monde, en secondes, lu par toutes les matières animées. */
export const pulse = { value: 0 }

/** Mouvement calculé par la carte graphique, point par point. */
export type Motion = {
  /** Horloge propre, pour un personnage qui accélère. */
  clock?: { value: number }
  /** Nage le long de z, tête vers -z : ampleur (m), ondulations par mètre, vitesse, début (z). */
  swim?: { size: number; waves: number; speed: number; from: number }
  /** Pièces articulées : voir `Batch.joint`. */
  joints?: boolean
}

const f = (n: number) => n.toFixed(4)

/** Ajoute le mouvement à un shader de three. */
export function animate(
  shader: { uniforms: Record<string, unknown>; vertexShader: string },
  { clock = pulse, swim, joints }: Motion,
) {
  shader.uniforms.pulse = clock
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      uniform float pulse;
      attribute float sway;
      attribute vec3 pivot;
      attribute vec4 swing;
      vec3 turnAround(vec3 p, float axis, float a) {
        float c = cos(a), s = sin(a);
        if (axis < 0.5) return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
        if (axis < 1.5) return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
        return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
      }
      // Ampleur nulle : la pièce tourne sans fin (roue, hélice). Sinon elle bat.
      float jointAngle() {
        float own = float(gl_InstanceID) * 1.7;
        return swing.y == 0.0
          ? pulse * swing.w + swing.z
          : swing.y * sin(pulse * swing.w + swing.z + own);
      }`,
    )
    .replace(
      "#include <beginnormal_vertex>",
      `#include <beginnormal_vertex>
      ${joints ? "objectNormal = turnAround(objectNormal, swing.x, jointAngle());" : ""}`,
    )
    .replace(
      "#include <begin_vertex>",
      /* glsl */ `#include <begin_vertex>
      ${joints ? "transformed = turnAround(transformed - pivot, swing.x, jointAngle()) + pivot;" : ""}
      ${
        swim
          ? `{
        float back = max(position.z - ${f(swim.from)}, 0.0);
        transformed.x += sin(pulse * ${f(swim.speed)} - position.z * ${f(swim.waves)} + float(gl_InstanceID) * 1.7) * ${f(swim.size)} * back;
      }`
          : ""
      }
      if (sway != 0.0) {
        vec4 planted = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          planted = instanceMatrix * planted;
        #endif
        vec3 rooted = (modelMatrix * planted).xyz;
        float gust = pulse * 1.15 + rooted.x * 0.13 + rooted.z * 0.10;
        transformed.x += sway * (sin(gust) + 0.35 * sin(gust * 2.7 + rooted.y * 0.35));
        transformed.z += sway * 0.65 * (cos(gust * 0.83) + 0.35 * sin(gust * 2.3 + rooted.y * 0.3));
      }`,
    )
}

export const motionKey = ({ clock, swim, joints }: Motion) =>
  `${clock ? "propre" : ""}${joints ? "articule" : ""}${swim ? JSON.stringify(swim) : ""}`

/** Matière lumineuse, sans ombre, qui suit les mêmes mouvements que `painted`. */
export function glowing(motion: Motion = {}) {
  const material = new MeshBasicMaterial({ vertexColors: true })
  material.customProgramCacheKey = () => `lueur-${motionKey(motion)}`
  material.onBeforeCompile = (shader) => animate(shader, motion)
  return material
}

type Place = (i: number, time: number, o: Object3D) => void

/** Une troupe : la même figure, chacune sur son trajet. L'avant des figures est vers +z. */
export class Crowd {
  readonly object: InstancedMesh
  private o = new Object3D()
  private next = new Object3D()

  constructor(
    geometry: BufferGeometry,
    material: Material,
    count: number,
    private place: Place,
    /** `front` : côté de la tête, 1 vers +z ou -1 vers -z. */
    private options: { tones?: readonly string[]; heading?: boolean; front?: 1 | -1 } = {},
  ) {
    this.object = new InstancedMesh(geometry, material, count)
    this.object.frustumCulled = false
    const { tones } = options
    if (tones) {
      const tone = new Color()
      for (let i = 0; i < count; i++) this.object.setColorAt(i, tone.set(tones[i % tones.length]))
    }
  }

  update(time: number) {
    const { o, next } = this
    for (let i = 0; i < this.object.count; i++) {
      o.rotation.set(0, 0, 0)
      o.scale.setScalar(1)
      this.place(i, time, o)
      if (this.options.heading) {
        // On regarde où l'on va : la position un instant plus tard.
        this.place(i, time + 0.08, next)
        const dx = next.position.x - o.position.x
        const dz = next.position.z - o.position.z
        if (Math.hypot(dx, dz) > 0.0005) {
          const { front = 1 } = this.options
          o.rotation.y = Math.atan2(dx * front, dz * front)
        }
      }
      o.updateMatrix()
      this.object.setMatrixAt(i, o.matrix)
    }
    this.object.instanceMatrix.needsUpdate = true
  }
}
