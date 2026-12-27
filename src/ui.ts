import type { Input } from "./game/input"
import { clock, describeRules, PRESETS, presetOf } from "./game/rules"
import { save, settings, type Tunable } from "./settings"
import type { WorldInfo } from "./world/world"

export const $ = <T extends HTMLElement = HTMLElement>(selector: string) => {
  const element = document.querySelector<T>(selector)
  if (!element) throw new Error(`${selector} absent`)
  return element
}
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)]

export const onClick = (selector: string, action: () => void) => {
  for (const element of all(selector)) element.addEventListener("click", action)
}
export const setText = (selector: string, text: string) => {
  for (const element of all(selector)) if (element.textContent !== text) element.textContent = text
}

export type Panel = "title" | "choice" | "rules" | "controls" | "settings" | "pause" | "result"

/** Écrans ouverts, du premier au dernier, et le bouton choisi dans chacun. */
let trail: { panel: Panel; focus?: HTMLElement }[] = []

export const openPanel = () => trail.at(-1)?.panel

function display() {
  const top = trail.at(-1)
  for (const section of all(".panel")) section.hidden = section.id !== top?.panel
  $("#hud").hidden = !!top
  document.body.classList.toggle("playing", !top)
  if (!top) {
    ;(document.activeElement as HTMLElement | null)?.blur()
    return
  }
  const first = `#${top.panel} :is([aria-pressed="true"], .main:not([data-back]))`
  if (!top.focus) $(`#${top.panel}`).scrollTop = 0
  const target = top.focus ?? document.querySelector<HTMLElement>(first) ?? focusables()[0]
  target?.focus({ preventScroll: !top.focus })
}

/** Affiche un seul écran, ou aucun pour jouer. */
export function show(panel?: Panel) {
  trail = panel ? [{ panel }] : []
  display()
}

/** Ouvre un écran par-dessus celui-ci ; `closePanel` y ramène. */
export function enterPanel(panel: Panel) {
  const top = trail.at(-1)
  if (top) top.focus = document.activeElement as HTMLElement
  trail.push({ panel })
  display()
}

/** Revient à l'écran précédent. Faux s'il n'y en a pas. */
export function closePanel() {
  if (trail.length < 2) return false
  trail.pop()
  display()
  return true
}

const focusables = () => {
  const open = openPanel()
  if (!open) return []
  return [...all(`#${open} :is(button, input, select)`), ...all("#update")].filter(
    (e) => !e.hidden && !(e as HTMLButtonElement).disabled,
  )
}

/** Choisit le champ le plus proche dans cette direction ; en haut ou en bas de liste, on boucle. */
function step(dx: number, dy: number) {
  const list = focusables()
  const current = document.activeElement as HTMLElement
  if (!list.includes(current)) {
    list[0]?.focus()
    return
  }
  const middle = (e: HTMLElement) => {
    const r = e.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }
  const from = middle(current)
  let best: HTMLElement | undefined
  let least = Infinity
  for (const e of list) {
    const to = middle(e)
    const along = (to.x - from.x) * dx + (to.y - from.y) * dy
    const aside = Math.abs((to.x - from.x) * dy) + Math.abs((to.y - from.y) * dx)
    if (along < 4 || (dx && aside > along)) continue
    if (along + aside * 0.5 < least) {
      least = along + aside * 0.5
      best = e
    }
  }
  if (!best && dy) best = dy > 0 ? list[0] : list.filter((e) => e.id !== "update").at(-1)
  best?.focus()
  best?.scrollIntoView({ block: "nearest" })
}

/** Change la valeur du champ choisi. Faux si ce n'est pas un champ réglable. */
function adjust(dx: number) {
  const field = document.activeElement
  if (field instanceof HTMLInputElement) {
    if (dx > 0) field.stepUp()
    else field.stepDown()
    field.dispatchEvent(new Event("input", { bubbles: true }))
  } else if (field instanceof HTMLSelectElement) {
    const { length } = field.options
    if (length) {
      field.selectedIndex = (field.selectedIndex + dx + length) % length
      field.dispatchEvent(new Event("input", { bubbles: true }))
    }
  } else return false
  return true
}

const move = (dx: number, dy: number) => {
  if (dy || (dx && !adjust(dx))) step(dx, dy)
}

/** Menus à la manette : croix ou stick pour choisir et régler, A pour valider. */
export function navigate(input: Input, time: number) {
  const [dx, dy] = input.menuStep(time)
  if (dx || dy) move(dx, dy)
  const current = document.activeElement
  if (input.usesGamepad && input.hit("a") && current instanceof HTMLButtonElement) current.click()
}

const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}
window.addEventListener("keydown", (e) => {
  const arrow = ARROWS[e.code]
  if (!arrow || !openPanel()) return
  e.preventDefault()
  move(...arrow)
})

/** Cartes des mondes, avec le meilleur temps pour les règles choisies. */
export function showWorlds(worlds: WorldInfo[], current: string, choose: (id: string) => void) {
  const list = $("#worlds")
  if (!list.childElementCount)
    for (const { id, name, goal, role } of worlds) {
      const card = document.createElement("button")
      card.dataset.world = id
      const picture = new Image()
      picture.src = `/mondes/${id}.jpg`
      picture.alt = ""
      const part = (tag: string, text = "") => {
        const element = document.createElement(tag)
        element.textContent = text
        return element
      }
      card.append(
        picture,
        part("strong", name),
        part("span", goal),
        part("small", `Tu es ${role}.`),
        part("em"),
      )
      card.addEventListener("click", () => {
        list.classList.add("loading")
        // Laisse le temps d'afficher l'attente : construire un monde occupe le PC une seconde.
        setTimeout(() => {
          choose(id)
          list.classList.remove("loading")
        }, 40)
      })
      list.append(card)
    }
  for (const card of list.querySelectorAll("button")) {
    card.setAttribute("aria-pressed", String(card.dataset.world === current))
    const best = settings.records[`${card.dataset.world}/${settings.count}/${settings.helps}`]
    const line = card.querySelector("em")
    if (line) line.textContent = best ? `Record : ${clock(best)}` : "Pas encore de record"
  }
  setText(".formula", describeRules(settings))
}

export function showScore(title: string, rows: [string, string][], record: string, won: boolean) {
  // Espace insécable : la ponctuation reste avec son mot.
  setText("#result h2", title.replace(/ ([!?])/g, "\u00a0$1"))
  $("#score").replaceChildren(...definitions(rows))
  setText("#record", record)
  $("#stay").hidden = !won
}

/** Relie chaque champ au réglage du même nom, et les formules aux règles. */
export function bindSettings(changed: () => void) {
  const fields = [
    ...document.querySelectorAll<HTMLInputElement | HTMLSelectElement>(".panel [name]"),
  ]
  const preset = $<HTMLSelectElement>("#preset")
  const print = () => {
    for (const field of fields) {
      const value = settings[field.name as Tunable]
      field.value = String(value)
      const output = field.parentElement?.querySelector("output")
      const { unit } = field.dataset
      if (output)
        output.textContent = `${(unit === "%" ? Math.round(value * 100) : value).toLocaleString("fr")}${unit}`
    }
    preset.value = presetOf(settings)
  }
  const apply = () => {
    print()
    save()
    changed()
  }
  for (const field of fields)
    field.addEventListener("input", () => {
      settings[field.name as Tunable] = Number(field.value)
      apply()
    })
  preset.addEventListener("input", () => {
    // « Sur mesure » ne change rien : c'est le nom des règles modifiées à la main.
    Object.assign(settings, PRESETS[preset.value])
    apply()
  })
  print()
}

export async function listCameras() {
  const select = $<HTMLSelectElement>("#camera")
  const devices = (await navigator.mediaDevices?.enumerateDevices().catch(() => [])) ?? []
  const cameras = devices.filter((d) => d.kind === "videoinput")
  select.replaceChildren(
    ...cameras.map((d, i) => new Option(d.label || `Webcam ${i + 1}`, d.deviceId)),
  )
  if (cameras.some((d) => d.deviceId === settings.camera)) select.value = settings.camera
}

const CONTROLS: [string, string, string][] = [
  ["Stick gauche", "Z Q S D", "Voler"],
  ["Stick droit", "Flèches", "Tourner la vue"],
  ["RT / LT", "Espace / C", "Monter, descendre"],
  ["A", "Maj", "Accélérer"],
  ["X", "F", "Demander une aide"],
  ["LB / RB", "- / +", "Voir large, voir de près"],
  ["Y", "R", "Recentrer la tête"],
  ["Menu", "Échap", "Pause"],
]

const definitions = (rows: [string, string][]) =>
  rows.flatMap(([term, text]) => {
    const dt = document.createElement("dt")
    const dd = document.createElement("dd")
    dt.textContent = term
    dd.textContent = text
    return [dt, dd]
  })

let shownFor: boolean | undefined
export function showControls(gamepad: boolean) {
  if (shownFor === gamepad) return
  shownFor = gamepad
  $("#keys").replaceChildren(
    ...definitions(CONTROLS.map(([pad, keys, action]) => [gamepad ? pad : keys, action])),
  )
  setText(
    "#help",
    gamepad
      ? "X : aide   ·   RT / LT : monter, descendre   ·   A : accélérer   ·   Menu : pause"
      : "F : aide   ·   Espace / C : monter, descendre   ·   Maj : accélérer   ·   Échap : pause",
  )
}
