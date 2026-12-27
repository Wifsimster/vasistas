import { DirectionalLight, Group, HemisphereLight } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { Bumblebee } from "../../world/heroes"
import { Mirror } from "../../world/mirror"
import { Particles } from "../../world/particles"
import { lathe } from "../../world/shapes"
import { halo } from "../../world/sprites"
import type { World, WorldInfo } from "../../world/world"
import { breeze } from "./blades"
import { createBuildings } from "./buildings"
import { createLand, createWater } from "./land"
import { ValleyLife } from "./life"
import { SPACE } from "./plan"
import { FOG } from "./tones"

/** Épi : des grains serrés autour d'une tige. */
function earOfWheat() {
  const grain = () =>
    lathe(
      [
        [0, -0.26],
        [0.13, -0.08],
        [0.12, 0.1],
        [0, 0.32],
      ],
      7,
    )
  const parts = [grain().translate(0, 0.92, 0)]
  for (let k = 0; k < 5; k++)
    for (let j = 0; j < 4; j++)
      parts.push(
        grain()
          .rotateZ(-0.5)
          .translate(0.17, 0.62 - k * 0.25, 0)
          .rotateY(j * 1.571 + k * 0.785),
      )
  parts.push(
    lathe(
      [
        [0.05, -1.15],
        [0.05, -0.4],
      ],
      6,
    ),
  )
  return mergeGeometries(parts)
}

function create(): World {
  const object = new Group()
  const land = createLand()
  const water = createWater()
  const buildings = createBuildings()
  const life = new ValleyLife()
  const fireflies = new Particles({
    count: 700,
    color: "#ffe27a",
    rise: 0.12,
    sway: 3.4,
    size: 0.13,
    shape: "flake",
  })
  const sun = new DirectionalLight("#ffb070", 1.9)
  sun.position.set(-0.8, 0.6, 0.55)
  const moon = new DirectionalLight("#6fb0e0", 0.9)
  moon.position.set(0.5, 0.5, -0.8)
  object.add(land.object, water, buildings.object, life.object, fireflies.object)
  object.add(new HemisphereLight("#ffd8d0", "#4a4a90", 1.4), sun, moon)

  const mirror = new Mirror([water, fireflies.object, ...land.unseen])
  const { uniforms } = water.material
  uniforms.mirror.value = mirror.target.texture
  uniforms.matrix.value = mirror.matrix
  let lit = 0
  return {
    hero: new Bumblebee(halo()),
    space: SPACE,
    object,
    fog: FOG,
    treasure: { shape: earOfWheat(), color: "#ffc23a" },
    update(moment) {
      const { time, dt, found, party, player } = moment
      // L'éclat gagne les champs depuis le moulin.
      lit += (found * 8 - lit) * Math.min(dt * 0.7, 1)
      breeze.lit.value = lit
      breeze.time.value = time
      breeze.player.value.copy(player)
      land.update(time)
      buildings.update(time, dt, found)
      life.update(time, party)
      fireflies.update(moment)
      uniforms.time.value = time
    },
    prepare: (gl, scene, camera) => mirror.render(gl, scene, camera),
    release: () => mirror.target.dispose(),
  }
}

export const CAMPAGNE: WorldInfo = {
  id: "campagne",
  name: "La Vallée du grand moulin",
  goal: "Le grand moulin s'est arrêté. Rapporte-lui ses épis d'or, semés au fil de l'eau et des blés.",
  role: "un bourdon",
  words: {
    found: "Un épi de plus : le moulin reprend de l'élan.",
    last: "Plus qu'un épi !",
    done: "Le grand moulin tourne à pleines ailes !",
  },
  music: { root: 349.23, beat: 0.31, scale: [0, 2, 4, 7, 9] },
  create,
}
