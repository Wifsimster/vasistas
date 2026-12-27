import type { Music } from "../world/world"

/** Boîte à musique et vent, fabriqués sur place : aucun fichier son. */
const MELODY = [
  4, -1, 2, 3, 4, -1, 6, -1, 5, 4, 3, -1, 2, -1, 0, -1, 1, -1, 2, 3, 2, -1, 4, -1, 3, 2, 1, -1, 0,
  -1, -1, -1,
]

export class Sound {
  private context?: AudioContext
  private master?: GainNode
  private echo?: DelayNode
  private wind?: GainNode
  private levels = { volume: 0.6, music: 1, wind: 1 }
  private beat = 0
  private nextBeat = 0
  private music: Music = { root: 392, beat: 0.29, scale: [0, 2, 4, 7, 9] }

  tune(music: Music) {
    this.music = music
  }

  private note(degree: number) {
    const { root, scale } = this.music
    return root * 2 ** ((scale[((degree % 5) + 5) % 5] + 12 * Math.floor(degree / 5)) / 12)
  }

  /** Après un geste du joueur seulement : le navigateur l'exige. */
  start() {
    if (this.context) {
      this.context.resume()
      return
    }
    const c = new AudioContext()
    this.context = c
    this.master = new GainNode(c, { gain: this.levels.volume })
    this.master.connect(new DynamicsCompressorNode(c)).connect(c.destination)
    this.echo = new DelayNode(c, { delayTime: 0.42 })
    const feedback = new GainNode(c, { gain: 0.38 })
    this.echo
      .connect(new BiquadFilterNode(c, { frequency: 2200 }))
      .connect(feedback)
      .connect(this.echo)
    feedback.connect(this.master)

    const noise = new AudioBuffer({ length: c.sampleRate * 3, sampleRate: c.sampleRate })
    const data = noise.getChannelData(0)
    let last = 0
    for (let i = 0; i < data.length; i++)
      data[i] = last = last * 0.97 + (Math.random() * 2 - 1) * 0.06
    const source = new AudioBufferSourceNode(c, { buffer: noise, loop: true })
    this.wind = new GainNode(c, { gain: 0.15 })
    source
      .connect(new BiquadFilterNode(c, { type: "bandpass", frequency: 520, Q: 0.5 }))
      .connect(this.wind)
      .connect(this.master)
    source.start()
    this.nextBeat = c.currentTime + 0.4
  }

  mix(levels: { volume: number; music: number; wind: number }) {
    this.levels = levels
    if (this.master && this.context)
      this.master.gain.setTargetAtTime(levels.volume, this.context.currentTime, 0.05)
  }

  update(speed: number, found: number) {
    const c = this.context
    if (!c || !this.wind) return
    const { music, wind } = this.levels
    this.wind.gain.setTargetAtTime(
      (0.12 + Math.min(speed / 20, 1) * 0.5) * wind,
      c.currentTime,
      0.2,
    )
    // Onglet resté en veille : on reprend au présent au lieu de rejouer le retard.
    if (this.nextBeat < c.currentTime - 0.5) this.nextBeat = c.currentTime
    while (this.nextBeat < c.currentTime + 0.12) {
      const step = this.beat % MELODY.length
      if (MELODY[step] >= 0) this.bell(this.note(MELODY[step]), this.nextBeat, 0.09 * music, 1.6)
      // La musique s'étoffe avec les étoiles ramenées.
      if (found >= 3 && step % 8 === 0)
        this.bell(this.note([-5, -3, -4, -5][step / 8]), this.nextBeat, 0.1 * music, 2.6)
      if (found >= 7 && step % 4 === 2)
        this.bell(this.note(MELODY[(step + 8) % 32] + 5), this.nextBeat, 0.035 * music, 1)
      this.beat++
      this.nextBeat += this.music.beat
    }
  }

  collect(index: number) {
    const c = this.context
    if (!c) return
    for (let i = 0; i < 6; i++)
      this.bell(this.note((index % 5) + i * 2), c.currentTime + i * 0.07, 0.16, 1.4)
  }

  pulse() {
    const c = this.context
    if (!c) return
    this.bell(this.note(7), c.currentTime, 0.12, 1)
    this.bell(this.note(9), c.currentTime + 0.12, 0.1, 1.2)
  }

  /** Temps écoulé : trois notes qui descendent. */
  lost() {
    const c = this.context
    if (!c) return
    for (let i = 0; i < 3; i++) this.bell(this.note(2 - i), c.currentTime + i * 0.3, 0.14, 2)
  }

  finale() {
    const c = this.context
    if (!c) return
    for (let i = 0; i < 24; i++) this.bell(this.note(i % 12), c.currentTime + i * 0.09, 0.12, 2.4)
  }

  private bell(frequency: number, at: number, gain: number, length: number) {
    const c = this.context
    if (!c || !this.master || !this.echo || !gain) return
    const out = new GainNode(c, { gain: 0 })
    out.gain.setValueAtTime(0, at)
    out.gain.linearRampToValueAtTime(gain, at + 0.006)
    out.gain.exponentialRampToValueAtTime(0.0001, at + length)
    out.connect(this.master)
    out.connect(this.echo)
    for (const [ratio, level] of [
      [1, 1],
      [3.01, 0.22],
      [5.4, 0.08],
    ]) {
      const tone = new OscillatorNode(c, { frequency: frequency * ratio })
      tone.connect(new GainNode(c, { gain: level })).connect(out)
      tone.start(at)
      tone.stop(at + length)
    }
  }
}
