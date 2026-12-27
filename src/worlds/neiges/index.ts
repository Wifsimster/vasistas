import { DirectionalLight, Group, HemisphereLight } from "three"
import { Creatures } from "../../world/creatures"
import { Lantern } from "../../world/lantern"
import { Mirror } from "../../world/mirror"
import { AMBER, HAZE } from "../../world/palette"
import { Particles } from "../../world/particles"
import { halo } from "../../world/sprites"
import type { World, WorldInfo } from "../../world/world"
import { createCity } from "./city"
import { Life } from "./life"
import { SPACE } from "./plan"
import { starGeometry, Tree } from "./tree"

const fog = { color: HAZE, density: 0.0056 }

function create(): World {
  const object = new Group()
  const { city, street } = createCity()
  const tree = new Tree(halo())
  const creatures = new Creatures()
  const life = new Life()
  const snow = new Particles({
    count: 5000,
    color: "#f2e4ff",
    rise: -2.2,
    sway: 1.2,
    size: 0.12,
    shape: "flake",
  })
  const warm = new DirectionalLight("#ff9ac0", 1.25)
  warm.position.set(-0.6, 0.8, 0.7)
  const cold = new DirectionalLight("#59a8ff", 1.1)
  cold.position.set(0.9, 0.3, -0.4)
  object.add(city, street, tree.object, creatures.object, life.object, snow.object)
  object.add(new HemisphereLight("#b592f0", "#6a2f7a", 1.9), warm, cold)

  const mirror = new Mirror([street, snow.object])
  const { uniforms } = street.material
  uniforms.mirror.value = mirror.target.texture
  uniforms.matrix.value = mirror.matrix
  uniforms.density.value = fog.density

  return {
    hero: new Lantern(halo()),
    space: SPACE,
    object,
    fog,
    treasure: { shape: starGeometry(0.75, 0.2), color: AMBER },
    update(moment) {
      const { time, dt, found, party } = moment
      tree.update(time, dt, found)
      creatures.update(time, party)
      life.update(time)
      snow.update(moment)
      uniforms.time.value = time
    },
    prepare: (gl, scene, camera) => mirror.render(gl, scene, camera),
    release: () => mirror.target.dispose(),
  }
}

export const NEIGES: WorldInfo = {
  id: "neiges",
  name: "Le Carrefour des neiges",
  goal: "Les étoiles du grand sapin sont tombées. Retrouve-les dans la ville pour le rallumer.",
  role: "une lanterne de papier",
  words: {
    found: "Une étoile de plus : le sapin se rallume.",
    last: "Plus qu'une étoile !",
    done: "Le sapin brille de nouveau !",
  },
  music: { root: 392, beat: 0.29, scale: [0, 2, 4, 7, 9] },
  create,
}
