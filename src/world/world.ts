import type {
  BufferGeometry,
  Object3D,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three"
import type { Space } from "./space"

export type Moment = {
  time: number
  dt: number
  /** Nombre d'objets retrouvés, sur douze. */
  found: number
  /** 0 → 1 quand tout est retrouvé. */
  party: number
  player: Vector3
  glass: Vector3
  /** Hauteur en pixels d'un objet d'un mètre placé à un mètre de l'œil. */
  pixels: number
}

export type World = {
  space: Space
  object: Object3D
  fog: { color: string; density: number }
  treasure: { shape: BufferGeometry; color: string }
  update(moment: Moment): void
  /** Rendu préparatoire, par exemple un reflet. */
  prepare?(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): void
  /** Libère ce qui n'est pas dans `object`. */
  release?(): void
}

/** Tonique (Hz), durée d'un temps (s) et gamme de cinq notes (demi-tons). */
export type Music = { root: number; beat: number; scale: number[] }

export type WorldInfo = {
  id: string
  name: string
  goal: string
  words: { found: string; last: string; done: string }
  music: Music
  create(): World
}
