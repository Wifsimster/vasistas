/** Manette Xbox (disposition standard), ou clavier. */
const BUTTONS = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  lb: 4,
  rb: 5,
  lt: 6,
  rt: 7,
  menu: 9,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
} as const
type Button = keyof typeof BUTTONS

const KEYS: Partial<Record<Button, string[]>> = {
  a: ["ShiftLeft"],
  x: ["KeyF"],
  y: ["KeyR"],
  lb: ["Minus", "NumpadSubtract"],
  rb: ["Equal", "NumpadAdd"],
}

/** Zone morte ronde, puis courbe douce : précis au centre, plein au bord. */
export function stick(x: number, y: number, dead = 0.16): [number, number] {
  const length = Math.hypot(x, y)
  if (length < dead) return [0, 0]
  const k = Math.min((length - dead) / (1 - dead), 1) ** 1.5 / length
  return [x * k, y * k]
}

/** Croix des manettes non standard : un seul axe, huit directions de -1 à 1, au-delà au repos. */
export function hat({ mapping, axes }: Pick<Gamepad, "mapping" | "axes">): [number, number] {
  const value = axes[9]
  if (mapping === "standard" || value === undefined || Math.abs(value) > 1.01) return [0, 0]
  const turn = ((value + 1) / 2) * 7 * (Math.PI / 4)
  return [Math.round(Math.sin(turn)) + 0, 0 - Math.round(Math.cos(turn))]
}

export class Input {
  move: [number, number] = [0, 0]
  look: [number, number] = [0, 0]
  lift = 0
  gamepad: Gamepad | null = null
  /** Dernier appareil utilisé : l'aide affichée s'y adapte. */
  usesGamepad = false
  vibrates = true
  private keys = new Set<string>()
  private held = new Set<Button>()
  private pressed = new Set<Button>()
  private seen = new Map<number, { pressed: string; axes: number[] }>()
  private repeatAt = 0

  constructor() {
    window.addEventListener("keydown", (e) => {
      this.keys.add(e.code)
      this.usesGamepad = false
    })
    window.addEventListener("keyup", (e) => this.keys.delete(e.code))
    window.addEventListener("blur", () => this.keys.clear())
  }

  /** À appeler une fois par image. */
  poll() {
    // Les manettes au format Xbox d'abord, puis les autres.
    const pads = navigator
      .getGamepads()
      .filter((p) => p !== null)
      .sort((a, b) => Number(b.mapping === "standard") - Number(a.mapping === "standard"))
    const moved = pads.filter((p) => this.changed(p))
    const pad =
      moved.find((p) => p.index === this.gamepad?.index) ??
      moved[0] ??
      pads.find((p) => p.index === this.gamepad?.index) ??
      null
    this.gamepad = pad
    if (moved.length) this.usesGamepad = true

    const key = (...codes: string[]) => (codes.some((c) => this.keys.has(c)) ? 1 : 0)
    const add = (a: [number, number], b: [number, number]): [number, number] => {
      const x = a[0] + b[0]
      const y = a[1] + b[1]
      const n = Math.max(1, Math.hypot(x, y))
      return [x / n, y / n]
    }
    this.move = add(pad ? stick(pad.axes[0], pad.axes[1]) : [0, 0], [
      key("KeyD") - key("KeyA"),
      key("KeyS") - key("KeyW"),
    ])
    this.look = add(pad ? stick(pad.axes[2], pad.axes[3]) : [0, 0], [
      key("ArrowRight") - key("ArrowLeft"),
      key("ArrowDown") - key("ArrowUp"),
    ])
    const trigger = (i: number) => pad?.buttons[i]?.value ?? 0
    this.lift =
      trigger(BUTTONS.rt) - trigger(BUTTONS.lt) + key("Space") - key("ControlLeft", "KeyC")

    const cross = pad ? hat(pad) : [0, 0]
    const arrows: Partial<Record<Button, boolean>> = {
      left: cross[0] < 0,
      right: cross[0] > 0,
      up: cross[1] < 0,
      down: cross[1] > 0,
    }
    this.pressed.clear()
    for (const name of Object.keys(BUTTONS) as Button[]) {
      const down =
        pad?.buttons[BUTTONS[name]]?.pressed || arrows[name] || key(...(KEYS[name] ?? [])) === 1
      if (down && !this.held.has(name)) this.pressed.add(name)
      if (down) this.held.add(name)
      else this.held.delete(name)
    }
  }

  /**
   * Quelqu'un touche-t-il cette manette ? On compare à sa dernière position : un volant ou une
   * manette virtuelle dont un axe reste bloqué ne prend pas la main.
   */
  private changed({ index, buttons, axes }: Gamepad) {
    const pressed = buttons.map((b) => Number(b.pressed)).join("")
    const before = this.seen.get(index)
    if (
      before
        ? before.pressed === pressed && axes.every((a, i) => Math.abs(a - before.axes[i]) < 0.3)
        : !pressed.includes("1")
    ) {
      if (!before) this.seen.set(index, { pressed, axes: [...axes] })
      return false
    }
    this.seen.set(index, { pressed, axes: [...axes] })
    return true
  }

  down = (button: Button) => this.held.has(button)
  hit = (button: Button) => this.pressed.has(button)

  /** Déplacement dans un menu : croix ou stick gauche de la manette, avec répétition. */
  menuStep(time: number): [number, number] {
    const pad = this.gamepad
    if (!pad) return [0, 0]
    const x =
      Number(this.held.has("right")) - Number(this.held.has("left")) || threshold(pad.axes[0])
    const y = Number(this.held.has("down")) - Number(this.held.has("up")) || threshold(pad.axes[1])
    if (!x && !y) {
      this.repeatAt = 0
      return [0, 0]
    }
    if (time < this.repeatAt) return [0, 0]
    this.repeatAt = time + (this.repeatAt ? 0.11 : 0.38)
    return y ? [0, y] : [x, 0]
  }

  rumble(strong: number, weak: number, duration: number) {
    if (!this.usesGamepad || !this.vibrates) return
    this.gamepad?.vibrationActuator
      ?.playEffect("dual-rumble", { duration, strongMagnitude: strong, weakMagnitude: weak })
      .catch(() => {})
  }
}

const threshold = (v: number) => (Math.abs(v) > 0.6 ? Math.sign(v) : 0)
