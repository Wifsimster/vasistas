/** Règles d'une partie, choisies avant de jouer. */
export type Rules = {
  /** Nombre d'objets à retrouver. */
  count: number
  /** Temps accordé, en minutes ; 0 = sans limite. */
  minutes: number
  /** Nombre d'aides ; -1 = illimitées. */
  helps: number
}

export const PRESETS: Record<string, Rules> = {
  balade: { count: 12, minutes: 0, helps: -1 },
  chrono: { count: 12, minutes: 10, helps: 3 },
  defi: { count: 12, minutes: 5, helps: 0 },
}

const same = (a: Rules, b: Rules) =>
  a.count === b.count && a.minutes === b.minutes && a.helps === b.helps

/** Nom de la formule qui correspond à ces règles, ou « libre ». */
export const presetOf = (rules: Rules) =>
  Object.keys(PRESETS).find((name) => same(PRESETS[name], rules)) ?? "libre"

export const describeRules = ({ count, minutes, helps }: Rules) =>
  [
    `${count} objets`,
    minutes ? `${minutes} minutes` : "sans limite de temps",
    helps < 0 ? "aides illimitées" : helps ? `${helps} aides` : "sans aide",
  ].join(", ")

export const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

/** Objets en jeu parmi `total`, répartis dans tout le monde et toujours les mêmes. */
export const pickSpots = (count: number, total: number) =>
  Array.from({ length: count }, (_, i) => Math.floor((i * total) / count))

/** Une partie en cours : temps, aides, victoire ou défaite. */
export class Match {
  elapsed = 0
  helpsUsed = 0
  outcome: "playing" | "won" | "lost" = "playing"

  constructor(readonly rules: Rules) {}

  /** Secondes restantes, ou `undefined` sans limite de temps. */
  get left() {
    return this.rules.minutes ? this.rules.minutes * 60 - this.elapsed : undefined
  }

  get helpsLeft() {
    return this.rules.helps < 0 ? Infinity : this.rules.helps - this.helpsUsed
  }

  help() {
    if (this.helpsLeft <= 0) return false
    this.helpsUsed++
    return true
  }

  /** Fait avancer le temps. L'objet attrapé à la dernière seconde compte. */
  advance(dt: number, found: number) {
    if (this.outcome !== "playing") return this.outcome
    this.elapsed += dt
    if (found >= this.rules.count) this.outcome = "won"
    else if (this.left !== undefined && this.left <= 0) this.outcome = "lost"
    return this.outcome
  }

  /** Seules les parties de même nombre d'objets et mêmes aides se comparent. */
  recordKey(world: string) {
    return `${world}/${this.rules.count}/${this.rules.helps}`
  }
}
