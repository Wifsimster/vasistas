import type { Input } from "./game/input"
import { save, settings } from "./settings"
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

export type Panel = "title" | "pause" | "settings"
let open: Panel | undefined

export const openPanel = () => open

export function show(panel?: Panel) {
  open = panel
  for (const id of ["title", "pause", "settings"]) $(`#${id}`).hidden = id !== panel
  $("#hud").hidden = panel !== undefined
  document.body.classList.toggle("playing", !panel)
  if (panel) (document.querySelector<HTMLElement>(`#${panel} .main`) ?? focusables()[0])?.focus()
  else (document.activeElement as HTMLElement | null)?.blur()
}

const focusables = () =>
  open
    ? [...all(`#${open} button, #${open} input, #${open} select`), ...all("#update")].filter(
        (e) => !e.hidden && !(e as HTMLButtonElement).disabled,
      )
    : []

/** Menus à la manette : haut et bas pour choisir, gauche et droite pour régler, A pour valider. */
export function navigate(input: Input, time: number) {
  const [dx, dy] = input.menuStep(time)
  const list = focusables()
  const current = document.activeElement as HTMLElement
  const index = list.indexOf(current)
  if (dy) list[(index + dy + list.length) % list.length]?.focus()
  if (dx && current instanceof HTMLInputElement) {
    if (dx > 0) current.stepUp()
    else current.stepDown()
    current.dispatchEvent(new Event("input", { bubbles: true }))
  }
  if (dx && current instanceof HTMLSelectElement && current.options.length) {
    current.selectedIndex =
      (current.selectedIndex + dx + current.options.length) % current.options.length
    current.dispatchEvent(new Event("change", { bubbles: true }))
  }
  if (input.usesGamepad && input.hit("a") && current instanceof HTMLButtonElement) current.click()
}

/** Choix du monde : le décor derrière l'accueil change aussitôt. */
export function showWorlds(worlds: WorldInfo[], current: string, choose: (id: string) => void) {
  const list = $("#worlds")
  if (!list.childElementCount)
    for (const { id, name } of worlds) {
      const button = document.createElement("button")
      button.textContent = name
      button.dataset.world = id
      button.addEventListener("click", () => {
        list.classList.add("loading")
        // Laisse le temps d'afficher l'attente : construire un monde occupe le PC une seconde.
        setTimeout(() => {
          choose(id)
          list.classList.remove("loading")
        }, 40)
      })
      list.append(button)
    }
  for (const button of list.querySelectorAll("button"))
    button.setAttribute("aria-pressed", String(button.dataset.world === current))
}

/** Relie les curseurs aux réglages. */
export function bindSettings(changed: () => void) {
  for (const slider of document.querySelectorAll<HTMLInputElement>("#settings input")) {
    const name = slider.name as "diagonal" | "strength" | "volume" | "fov"
    const output = slider.parentElement?.querySelector("output") as HTMLOutputElement
    const print = () => {
      const value = slider.dataset.unit === "%" ? Math.round(settings[name] * 100) : settings[name]
      output.textContent = `${value.toLocaleString("fr")}${slider.dataset.unit}`
    }
    slider.value = String(settings[name])
    print()
    slider.addEventListener("input", () => {
      settings[name] = slider.valueAsNumber
      print()
      save()
      changed()
    })
  }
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
  ["X", "F", "Montrer où chercher"],
  ["LB / RB", "- / +", "Voir large, voir de près"],
  ["Y", "R", "Recentrer la tête"],
]

let shownFor: boolean | undefined
export function showControls(gamepad: boolean) {
  if (shownFor === gamepad) return
  shownFor = gamepad
  const rows = CONTROLS.flatMap(([pad, keys, action]) => {
    const dt = document.createElement("dt")
    const dd = document.createElement("dd")
    dt.textContent = gamepad ? pad : keys
    dd.textContent = action
    return [dt, dd]
  })
  $("#controls").replaceChildren(...rows)
  setText(
    "#help",
    gamepad
      ? "X : m'aider   ·   RT / LT : monter, descendre   ·   A : accélérer   ·   Menu : pause"
      : "F : m'aider   ·   Espace / C : monter, descendre   ·   Maj : accélérer   ·   Échap : pause",
  )
}
