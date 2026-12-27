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

/** Allure du héros : direction dans son repère, de -1 à 1 en marche et jusqu'à 2 en accéléré. */
export type Stride = {
  time: number
  dt: number
  position: Vector3
  yaw: number
  side: number
  forward: number
  lift: number
  boost: number
}

/** Le personnage que l'on pilote. Il se place lui-même. */
export type Hero = { object: Object3D; update(stride: Stride): void }

export type World = {
  hero: Hero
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
  /** Qui l'on est dans ce monde. */
  role: string
  words: { found: string; last: string; done: string }
  music: Music
  create(): World
}
