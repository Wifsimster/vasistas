import { CanvasTexture } from "three"

/** Halo doux, pour les lumières. */
export function halo() {
  const canvas = new OffscreenCanvas(128, 128)
  const c = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, "rgba(255,255,255,1)")
  g.addColorStop(0.25, "rgba(255,255,255,.35)")
  g.addColorStop(1, "rgba(255,255,255,0)")
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return new CanvasTexture(canvas)
}
