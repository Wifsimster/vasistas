import type { Rules } from "./game/rules"

export type Settings = Rules & {
  /** Dernier monde visité. */
  world: string
  /** Suivi de la tête demandé : relancé tout seul au prochain démarrage. */
  tracking: boolean
  camera: string
  /** Diagonale de l'écran, en pouces. */
  diagonal: number
  /** 1 = relief exact d'une vraie fenêtre. */
  strength: number
  /** Champ horizontal de la webcam, en degrés. */
  fov: number
  /** Position de la tête, en mètres, qui correspond au centre de l'écran. */
  center: { x: number; y: number }
  volume: number
  music: number
  wind: number
  /** Part de la définition ; 0 = selon le PC. */
  quality: number
  /** Vitesse de rotation de la vue. */
  turn: number
  /** 1 = stick droit vers le haut pour regarder en bas. */
  invert: number
  rumble: number
  /** 1 = rappel des touches en bas de l'écran. */
  tips: number
  /** Meilleurs temps, en secondes, par monde et par règles. */
  records: Record<string, number>
}

/** Réglages numériques, chacun relié à un champ du même nom dans la page. */
export type Tunable = {
  [K in keyof Settings]: Settings[K] extends number ? K : never
}[keyof Settings]

const KEY = "vasistas"
const DEFAULTS: Settings = {
  world: "",
  tracking: false,
  camera: "",
  diagonal: 27,
  strength: 1,
  fov: 70,
  center: { x: 0, y: 0 },
  volume: 0.6,
  music: 1,
  wind: 1,
  quality: 0,
  turn: 1,
  invert: 0,
  rumble: 1,
  tips: 1,
  count: 12,
  minutes: 0,
  helps: -1,
  records: {},
}

function load(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }
  } catch {
    return { ...DEFAULTS }
  }
}

export const settings = load()
export const save = () => localStorage.setItem(KEY, JSON.stringify(settings))
