import { DirectionalLight, Group, HemisphereLight, SphereGeometry } from "three"
import { Fish } from "../../world/heroes"
import { Particles } from "../../world/particles"
import { halo } from "../../world/sprites"
import type { World, WorldInfo } from "../../world/world"
import { SeaLife } from "./life"
import { Lighthouse } from "./lighthouse"
import { SPACE } from "./plan"
import { createScenery } from "./scenery"

const fog = { color: "#0b4a78", density: 0.0085 }

function create(): World {
  const object = new Group()
  const scenery = createScenery(fog)
  const lighthouse = new Lighthouse(halo())
  const life = new SeaLife()
  const bubbles = new Particles({
    count: 1500,
    color: "#b8fff4",
    rise: 1.3,
    sway: 0.8,
    size: 0.2,
    shape: "bubble",
  })
  const sun = new DirectionalLight("#a0f4ff", 1.9)
  sun.position.set(-0.4, 1, 0.45)
  const rose = new DirectionalLight("#ff5fae", 1)
  rose.position.set(0.9, 0.1, 0.3)
  object.add(scenery.object, lighthouse.object, life.object, bubbles.object)
  object.add(new HemisphereLight("#7fd8ff", "#7a3ac0", 2.1), sun, rose)
  return {
    hero: new Fish(halo()),
    space: SPACE,
    object,
    fog,
    treasure: { shape: new SphereGeometry(0.62, 24, 16), color: "#ffd9ec" },
    update(moment) {
      scenery.update(moment.time)
      lighthouse.update(moment.time, moment.dt, moment.found)
      life.update(moment.time, moment.party)
      bubbles.update(moment)
    },
  }
}

export const ABYSSES: WorldInfo = {
  id: "abysses",
  name: "Les Abysses de corail",
  goal: "Le phare englouti s'est éteint. Rapporte ses perles, cachées dans le récif.",
  role: "un poisson voile",
  words: {
    found: "Une perle de plus : un anneau du phare s'allume.",
    last: "Plus qu'une perle !",
    done: "Le phare éclaire de nouveau les fonds !",
  },
  music: { root: 293.7, beat: 0.4, scale: [0, 3, 5, 7, 10] },
  create,
}
