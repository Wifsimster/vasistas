export type Settings = {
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
  volume: number
  /** Position de la tête, en mètres, qui correspond au centre de l'écran. */
  center: { x: number; y: number }
}

const KEY = "vasistas"
const DEFAULTS: Settings = {
  world: "",
  tracking: false,
  camera: "",
  diagonal: 27,
  strength: 1,
  fov: 70,
  volume: 0.6,
  center: { x: 0, y: 0 },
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
