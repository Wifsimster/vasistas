import { DirectionalLight, Group, HemisphereLight } from "three"
import { Dragon } from "../../world/heroes"
import { Particles } from "../../world/particles"
import { lathe } from "../../world/shapes"
import { halo } from "../../world/sprites"
import type { World, WorldInfo } from "../../world/world"
import { Cherry } from "./cherry"
import { createIslands } from "./islands"
import { SkyLife } from "./life"
import { SPACE } from "./plan"
import { createSky } from "./sky"

function create(): World {
  const object = new Group()
  const islands = createIslands()
  const cherry = new Cherry(halo())
  const life = new SkyLife()
  const sky = createSky()
  const petals = new Particles({
    count: 1300,
    color: "#ffb0c8",
    rise: -0.9,
    sway: 2.6,
    size: 0.24,
    shape: "petal",
  })
  const sun = new DirectionalLight("#ff9a5a", 2.1)
  sun.position.set(-0.75, 0.55, 0.15)
  const blue = new DirectionalLight("#6a7aff", 0.9)
  blue.position.set(0.8, 0.2, 0.6)
  object.add(sky.object, islands.object, cherry.object, life.object, petals.object)
  object.add(new HemisphereLight("#e6d6ff", "#b0506a", 1.6), sun, blue)
  return {
    hero: new Dragon(halo()),
    space: SPACE,
    object,
    fog: { color: "#b8486a", density: 0.0046 },
    // Une flamme : goutte effilée
    treasure: {
      shape: lathe(
        [
          [0, -0.62],
          [0.36, -0.42],
          [0.5, -0.08],
          [0.36, 0.32],
          [0.14, 0.66],
          [0, 1.02],
        ],
        14,
      ),
      color: "#ffa040",
    },
    update(moment) {
      const { time, dt, found, party, glass } = moment
      islands.update(time)
      cherry.update(time, dt, found)
      life.update(time, party, glass)
      sky.update(time)
      petals.update(moment)
    },
  }
}

export const ARCHIPEL: WorldInfo = {
  id: "archipel",
  name: "L'Archipel des lanternes",
  goal: "Le grand cerisier s'est endormi. Rends-lui ses flammes, éparpillées d'île en île.",
  role: "un petit dragon",
  words: {
    found: "Une flamme de plus : le cerisier fleurit.",
    last: "Plus qu'une flamme !",
    done: "Le cerisier est en fleurs !",
  },
  music: { root: 440, beat: 0.33, scale: [0, 2, 3, 7, 8] },
  create,
}
