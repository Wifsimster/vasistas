import { describe, expect, it } from "vitest"
import { clock, Match, PRESETS, pickSpots, presetOf } from "./rules"

describe("règles", () => {
  it("reconnaît une formule, et une partie sur mesure", () => {
    expect(presetOf({ ...PRESETS.defi })).toBe("defi")
    expect(presetOf({ ...PRESETS.defi, count: 6 })).toBe("libre")
  })

  it("répartit les objets sans doublon", () => {
    for (const count of [6, 9, 12]) {
      const picked = pickSpots(count, 12)
      expect(new Set(picked).size).toBe(count)
      expect(Math.max(...picked)).toBeLessThan(12)
    }
  })

  it("compte les aides, limitées ou non", () => {
    const limited = new Match({ count: 6, minutes: 0, helps: 1 })
    expect([limited.help(), limited.help()]).toEqual([true, false])
    const free = new Match(PRESETS.balade)
    for (let i = 0; i < 50; i++) expect(free.help()).toBe(true)
  })

  it("perd quand le temps est écoulé, gagne à la dernière seconde", () => {
    const late = new Match({ count: 6, minutes: 1, helps: 0 })
    late.advance(59, 5)
    expect(late.outcome).toBe("playing")
    late.advance(2, 5)
    expect(late.outcome).toBe("lost")
    const just = new Match({ count: 6, minutes: 1, helps: 0 })
    just.advance(61, 6)
    expect(just.outcome).toBe("won")
    just.advance(10, 6)
    expect(just.elapsed).toBe(61)
  })

  it("affiche le temps", () => {
    expect(clock(65.9)).toBe("1:05")
    expect(clock(-1)).toBe("0:00")
  })
})
