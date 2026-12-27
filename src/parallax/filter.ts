const alpha = (cutoff: number, dt: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt))

/**
 * Filtre « One Euro » : très lisse à l'arrêt, réactif en mouvement. `at` prolonge ensuite le
 * mouvement entre deux images de la webcam, plus lente que l'écran.
 */
export class OneEuro {
  private value = 0
  private speed = 0
  private time = -1

  constructor(
    private minCutoff = 1.4,
    private beta = 14,
  ) {}

  push(raw: number, time: number) {
    if (this.time < 0 || time - this.time > 0.5) {
      this.value = raw
      this.speed = 0
    } else {
      const dt = Math.max(time - this.time, 0.001)
      this.speed += alpha(2.5, dt) * ((raw - this.value) / dt - this.speed)
      this.value +=
        alpha(this.minCutoff + this.beta * Math.abs(this.speed), dt) * (raw - this.value)
    }
    this.time = time
  }

  at(time: number) {
    return this.value + this.speed * Math.min(Math.max(time - this.time, 0), 0.05)
  }
}
