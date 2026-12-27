import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from "three"
import {
  AMBER,
  CREAM,
  CYAN,
  INK,
  MAGENTA,
  PINK,
  PLUM,
  TEAL,
  VIOLET,
  WINE,
} from "../../world/palette"
import { type Random, seeded } from "../../world/random"
import { BUILDINGS, TRAIN } from "./plan"

const JAPANESE =
  '"Yu Gothic UI", "Yu Gothic", "Meiryo", "Noto Sans CJK JP", "MS Gothic", sans-serif'

function canvas(width: number, height = width) {
  const element = document.createElement("canvas")
  element.width = width
  element.height = height
  return element.getContext("2d") as CanvasRenderingContext2D
}

function texture(context: CanvasRenderingContext2D, repeat = false) {
  const map = new CanvasTexture(context.canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  if (repeat) map.wrapS = map.wrapT = RepeatWrapping
  return map
}

/** Traces de pinceau, pour casser les aplats. */
function brush(c: CanvasRenderingContext2D, random: Random, colors: string[], count: number) {
  const { width, height } = c.canvas
  c.save()
  for (let i = 0; i < count; i++) {
    c.globalAlpha = random.range(0.04, 0.16)
    c.fillStyle = random.pick(colors)
    const w = random.range(10, 90)
    c.fillRect(random.range(-20, width), random.range(-20, height), w, random.range(3, 16))
  }
  c.restore()
}

/** Une façade = 4 travées × 4 étages. Le même dessin donne la couleur et ce qui brille. */
export const BAYS = 4
export const FLOORS = 4

export function facade(style: number) {
  const S = 1024
  const random = seeded(90 + style)
  const color = canvas(S)
  const light = canvas(S)
  const wall = [VIOLET, WINE, PLUM, "#3a3568"][style]
  color.fillStyle = wall
  color.fillRect(0, 0, S, S)
  brush(color, random, [INK, MAGENTA, VIOLET, "#6a3a80"], 260)
  light.fillStyle = "#000"
  light.fillRect(0, 0, S, S)
  const cell = S / BAYS
  // Briques ou panneaux
  color.strokeStyle = INK
  for (let y = 0; y < S; y += style === 1 ? 16 : 64) {
    color.globalAlpha = style === 1 ? 0.18 : 0.35
    color.lineWidth = 2
    color.beginPath()
    color.moveTo(0, y)
    color.lineTo(S, y)
    color.stroke()
  }
  color.globalAlpha = 1
  for (let floor = 0; floor < FLOORS; floor++) {
    for (let bay = 0; bay < BAYS; bay++) {
      const x = bay * cell
      const y = floor * cell
      const wide = style === 2 ? 190 : style === 3 ? 206 : random.pick([120, 160])
      const high = style === 3 ? 116 : 136
      const wx = x + (cell - wide) / 2
      const wy = y + 56
      const lit = random.chance(0.42)
      const glow = lit ? random.pick([AMBER, AMBER, CREAM, "#ff8a5c", CYAN, PINK]) : "#241a4a"
      color.fillStyle = INK
      color.fillRect(wx - 9, wy - 9, wide + 18, high + 18)
      color.fillStyle = lit ? glow : "#2e2a66"
      color.fillRect(wx, wy, wide, high)
      if (lit) {
        light.fillStyle = glow
        light.fillRect(wx, wy, wide, high)
        // Intérieur : silhouettes de meubles, plantes, rideaux
        for (const c of [color, light]) {
          c.fillStyle = c === color ? "rgba(60,20,50,.75)" : "rgba(0,0,0,.72)"
          for (let k = 0; k < 4; k++) {
            const w = 12 + ((k * 37 + bay * 23 + floor * 11) % 34)
            const h = 18 + ((k * 53 + bay * 31 + floor * 17) % 50)
            c.fillRect(wx + (k * wide) / 4 + 4, wy + high - h, w, h)
          }
          if ((bay + floor) % 3 === 0) c.fillRect(wx, wy, wide * 0.26, high)
        }
      } else {
        color.fillStyle = "rgba(110,140,230,.35)"
        color.beginPath()
        color.moveTo(wx + wide * 0.2, wy)
        color.lineTo(wx + wide * 0.5, wy)
        color.lineTo(wx + wide * 0.2, wy + high)
        color.lineTo(wx, wy + high)
        color.fill()
      }
      // Croisillons
      for (const c of [color, light]) {
        c.strokeStyle = c === color ? INK : "#000"
        c.lineWidth = 7
        c.beginPath()
        for (let k = 1; k < (wide > 170 ? 3 : 2); k++) {
          const mx = wx + (wide * k) / (wide > 170 ? 3 : 2)
          c.moveTo(mx, wy)
          c.lineTo(mx, wy + high)
        }
        c.moveTo(wx, wy + high * 0.36)
        c.lineTo(wx + wide, wy + high * 0.36)
        c.stroke()
      }
      // Appui de fenêtre et neige
      color.fillStyle = "#5a3a78"
      color.fillRect(wx - 14, wy + high + 8, wide + 28, 12)
      color.fillStyle = "#cfc0ea"
      color.fillRect(wx - 12, wy + high + 5, wide * random.range(0.4, 1), 6)
    }
    // Bandeau d'étage
    color.fillStyle = INK
    color.fillRect(0, floor * cell, S, 8)
    color.fillStyle = "rgba(255,90,160,.28)"
    color.fillRect(0, floor * cell + 8, S, 5)
  }
  return { map: texture(color, true), glow: texture(light, true) }
}

/** Rez-de-chaussée : vitrines, portes, stores. */
export function shops() {
  const W = 2048
  const H = 256
  const random = seeded(77)
  const color = canvas(W, H)
  const light = canvas(W, H)
  color.fillStyle = PLUM
  color.fillRect(0, 0, W, H)
  light.fillStyle = "#000"
  light.fillRect(0, 0, W, H)
  const names = ["ラーメン", "喫茶", "本屋", "花", "パン", "カラオケ", "薬", "酒"]
  const tones = [AMBER, "#ff7a4a", CREAM, PINK, AMBER, CYAN, "#7dffb0", "#ff5a6a"]
  for (let i = 0; i < 8; i++) {
    const x = i * 256
    const open = i !== 5
    color.fillStyle = INK
    color.fillRect(x + 8, 62, 240, 194)
    for (const c of [color, light]) {
      const gradient = c.createLinearGradient(0, 70, 0, 256)
      gradient.addColorStop(0, tones[i])
      gradient.addColorStop(1, c === color ? "#a8385c" : "#5a1a20")
      c.fillStyle = open ? gradient : c === color ? "#4a4580" : "#000"
      c.fillRect(x + 16, 72, 148, 150)
      c.fillRect(x + 176, 72, 62, 184)
      c.fillStyle = c === color ? "#5a1f3e" : "#000"
      if (open)
        for (let k = 0; k < 9; k++) {
          const h = random.range(16, 70)
          c.fillRect(x + 20 + k * 16, 222 - h, 11, h)
        }
      else for (let k = 0; k < 10; k++) c.fillRect(x + 16, 74 + k * 15, 148, 3)
      c.fillStyle = c === color ? INK : "#000"
      c.fillRect(x + 88, 72, 5, 150)
      c.fillRect(x + 205, 72, 4, 184)
    }
    // Enseigne en bandeau
    for (const c of [color, light]) {
      c.fillStyle = c === color ? [WINE, TEAL, "#7a3a1a", MAGENTA][i % 4] : "#2a0a18"
      c.fillRect(x + 6, 8, 244, 50)
      c.fillStyle = CREAM
      c.font = `900 38px ${JAPANESE}`
      c.textAlign = "center"
      c.textBaseline = "middle"
      c.fillText(names[i], x + 128, 34)
    }
  }
  return { map: texture(color, true), glow: texture(light, true) }
}

export type Sign = { text: string; color: string; vertical: boolean }
export const SIGNS: Sign[] = [
  { text: "ホテル", color: PINK, vertical: true },
  { text: "星空", color: CYAN, vertical: true },
  { text: "カラオケ", color: "#c77dff", vertical: true },
  { text: "ゆきまち", color: CYAN, vertical: true },
  { text: "ラーメン", color: "#ff6a4a", vertical: true },
  { text: "銀河", color: PINK, vertical: true },
  { text: "広場 →", color: CYAN, vertical: false },
  { text: "☕ 喫茶", color: AMBER, vertical: false },
]

/** Toutes les enseignes dans une image de 8 colonnes, une par enseigne. */
export function signs() {
  const c = canvas(2048, 1024)
  c.fillStyle = "#160a26"
  c.fillRect(0, 0, 2048, 1024)
  SIGNS.forEach((sign, i) => {
    const x = i * 256
    c.save()
    c.beginPath()
    c.rect(x, 0, 256, 1024)
    c.clip()
    c.shadowColor = sign.color
    c.strokeStyle = sign.color
    c.fillStyle = sign.color
    c.lineWidth = 12
    c.shadowBlur = 30
    c.strokeRect(x + 22, 22, 212, 980)
    c.textAlign = "center"
    c.textBaseline = "middle"
    if (sign.vertical) {
      const letters = [...sign.text]
      const step = 900 / letters.length
      const size = Math.min(170, step * 0.86)
      c.font = `900 ${size}px ${JAPANESE}`
      letters.forEach((letter, k) => {
        c.save()
        c.translate(x + 128, 62 + step * (k + 0.5))
        // En vertical, le trait d'allongement tourne d'un quart de tour.
        if (letter === "ー") c.rotate(Math.PI / 2)
        c.fillText(letter, 0, 0)
        c.restore()
      })
    } else {
      c.translate(x + 128, 512)
      c.rotate(-Math.PI / 2)
      c.font = `900 150px ${JAPANESE}`
      c.fillText(sign.text, 0, 8)
    }
    c.restore()
  })
  return texture(c)
}

export type Glow = { x: number; z: number; color: string; size: number }

/** Sol mouillé : chaussée, trottoirs, passages piétons et reflets des lumières, peints ensemble. */
export function ground(extent: number, glows: Glow[]) {
  const S = 4096
  const c = canvas(S)
  const random = seeded(5)
  const px = S / (extent * 2)
  const X = (v: number) => (v + extent) * px
  const rect = (x0: number, z0: number, x1: number, z1: number) =>
    c.fillRect(X(x0), X(z0), (x1 - x0) * px, (z1 - z0) * px)
  c.fillStyle = "#3b2158"
  c.fillRect(0, 0, S, S)
  brush(c, random, [INK, "#5a2a70", "#2a1a50", "#6a2a60"], 2600)
  // Trottoirs autour de chaque pâté
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      for (const a of [27, 61])
        for (const b of [27, 61]) {
          const x = sx * a
          const z = sz * b
          const h = a === 27 ? 16.6 : 15.2
          const v = b === 27 ? 16.6 : 15.2
          c.fillStyle = INK
          rect(x - h - 0.25, z - v - 0.25, x + h + 0.25, z + v + 0.25)
          c.fillStyle = "#6b4a8c"
          rect(x - h, z - v, x + h, z + v)
          c.strokeStyle = "rgba(28,15,46,.4)"
          c.lineWidth = 2
          for (let k = -h; k < h; k += 1.4) {
            c.beginPath()
            c.moveTo(X(x + k), X(z - v))
            c.lineTo(X(x + k), X(z + v))
            c.moveTo(X(x - h), X(z + k))
            c.lineTo(X(x + h), X(z + k))
            c.stroke()
          }
        }
  // Marquages
  c.fillStyle = "rgba(230,215,250,.8)"
  for (const side of [-1, 1])
    for (let k = -8.5; k < 9; k += 1.7) {
      rect(k, side * 13.5 - 1.7, k + 0.9, side * 13.5 + 1.7)
      rect(side * 13.5 - 1.7, k, side * 13.5 + 1.7, k + 0.9)
    }
  c.fillStyle = AMBER
  for (const side of [-1, 1]) {
    for (const lane of [-0.25, 0.12]) {
      rect(lane, side > 0 ? 17 : -90, lane + 0.13, side > 0 ? 90 : -17)
      rect(side > 0 ? 17 : -90, lane, side > 0 ? 90 : -17, lane + 0.13)
    }
  }
  // Neige tassée le long des trottoirs
  c.fillStyle = "#d8c9f5"
  for (let i = 0; i < 5200; i++) {
    const edge = random.pick([10.4, 12.7, 41.6, 46.4]) * random.pick([-1, 1])
    const drift = (random.next() + random.next() + random.next() - 1.5) * 0.7
    const along = random.range(10, 95) * random.pick([-1, 1])
    const [x, z] = random.chance(0.5) ? [edge + drift, along] : [along, edge + drift]
    c.globalAlpha = random.range(0.2, 0.75)
    c.beginPath()
    c.arc(X(x), X(z), random.range(0.05, 0.32) * px, 0, 7)
    c.fill()
  }
  // Reflets
  c.globalAlpha = 1
  c.globalCompositeOperation = "lighter"
  for (const glow of glows) {
    const r = glow.size * px
    const g = c.createRadialGradient(X(glow.x), X(glow.z), 0, X(glow.x), X(glow.z), r)
    g.addColorStop(0, `${glow.color}aa`)
    g.addColorStop(0.4, `${glow.color}44`)
    g.addColorStop(1, `${glow.color}00`)
    c.fillStyle = g
    c.fillRect(X(glow.x) - r, X(glow.z) - r, r * 2, r * 2)
  }
  // Ombre au pied des murs et sous la voie
  c.globalCompositeOperation = "multiply"
  c.shadowColor = "#1c0f2e"
  c.shadowBlur = 1.6 * px
  c.fillStyle = "#1c0f2e"
  for (const b of BUILDINGS)
    rect(b.x - b.width / 2, b.z - b.depth / 2, b.x + b.width / 2, b.z + b.depth / 2)
  c.shadowBlur = 0
  c.fillStyle = "#6a4a90"
  rect(-extent, TRAIN.z - 2, extent, TRAIN.z + 2)
  return texture(c)
}
