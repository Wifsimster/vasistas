import {
  BackSide,
  type BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { Batch, type Vec } from "../../world/build"
import { NOISE } from "../../world/glsl"
import { painted } from "../../world/paint"
import {
  AMBER,
  CREAM,
  CYAN,
  HAZE,
  INK,
  MAGENTA,
  PINK,
  PLUM,
  SNOW,
  TEAL,
  VIOLET,
  WINE,
} from "../../world/palette"
import { seeded } from "../../world/random"
import { BUILDINGS, type Building, TRAIN } from "./plan"
import { BAYS, FLOORS, facade, type Glow, ground, SIGNS, shops, signs } from "./textures"

const SHOP = 4
const EXTENT = 130

/** Les quatre murs d'un bâtiment : normale et largeur. */
const walls = (b: Building) =>
  [
    { nx: 0, nz: 1, width: b.width, out: b.depth / 2 },
    { nx: 0, nz: -1, width: b.width, out: b.depth / 2 },
    { nx: 1, nz: 0, width: b.depth, out: b.width / 2 },
    { nx: -1, nz: 0, width: b.depth, out: b.width / 2 },
  ].map((w) => ({
    ...w,
    turn: Math.atan2(w.nx, w.nz),
    /** Point du mur : `along` vers la droite quand on le regarde, `off` vers l'extérieur. */
    at: (along: number, y: number, off = 0): Vec => [
      b.x + w.nx * (w.out + off) + w.nz * along,
      y,
      b.z + w.nz * (w.out + off) - w.nx * along,
    ],
  }))

function panel(
  center: Vec,
  turn: number,
  width: number,
  height: number,
  uv: [number, number, number, number],
  tint = new Color(1, 1, 1),
  lit = false,
) {
  const plane = new PlaneGeometry(width, height)
  // En ville, le pied des murs prend la lumière de la rue et le haut celle de la nuit.
  const cool = lit ? tint.clone().multiply(new Color(0.92, 0.84, 1.3)) : tint
  const warm = lit ? tint.clone().multiply(new Color(1.7, 1.12, 1.1)) : tint
  const [u0, v0, u1, v1] = uv
  plane.setAttribute("uv", new Float32BufferAttribute([u0, v1, u1, v1, u0, v0, u1, v0], 2))
  plane.setAttribute(
    "color",
    new Float32BufferAttribute(
      [cool, cool, warm, warm].flatMap((c) => c.toArray()),
      3,
    ),
  )
  return plane.rotateY(turn).translate(...center)
}

/** La ville, et sa chaussée à part : elle ne doit pas se refléter dans elle-même. */
export function createCity() {
  const city = new Group()
  const random = seeded(41)
  const solid = new Batch()
  const glow = new Batch()
  const facades: BufferGeometry[][] = [[], [], [], []]
  const shopPanels: BufferGeometry[] = []
  const signPanels: BufferGeometry[] = []
  const glows: Glow[] = [
    { x: 0, z: 0, color: AMBER, size: 22 },
    { x: 0, z: 9, color: PINK, size: 9 },
  ]
  let signIndex = 0

  for (const b of BUILDINGS) {
    const tint = new Color().setHSL(0.78 + b.tint * 0.2, 0.35, 0.82)
    const floors = (b.height - SHOP) / 3
    const neon = random.pick([PINK, CYAN, MAGENTA, CYAN, AMBER])
    for (const wall of walls(b)) {
      const bays = Math.max(2, Math.round(wall.width / 3))
      const u = Math.floor(random.next() * BAYS) / BAYS
      const v = Math.floor(random.next() * FLOORS) / FLOORS
      facades[b.style].push(
        panel(
          wall.at(0, SHOP + (floors * 3) / 2),
          wall.turn,
          wall.width,
          floors * 3,
          [u, v, u + bays / BAYS, v + floors / FLOORS],
          tint,
          true,
        ),
      )
      const count = Math.max(1, Math.round(wall.width / SHOP))
      const s = Math.floor(random.next() * 8) / 8
      shopPanels.push(
        panel(wall.at(0, SHOP / 2), wall.turn, wall.width, SHOP, [s, 0, s + count / 8, 1]),
      )
      const turn: Vec = [0, wall.turn, 0]
      const bay = wall.width / bays
      solid.box([wall.width + 0.5, 0.28, 0.5], INK, wall.at(0, SHOP + 0.1, 0.1), turn)

      // Stores au-dessus des vitrines, neige dessus
      for (let i = 0; i < count; i++) {
        if (!random.chance(0.6)) continue
        const x = ((i + 0.5) / count - 0.5) * wall.width
        solid.box(
          [wall.width / count - 0.5, 0.12, 1.3],
          random.pick([MAGENTA, WINE, TEAL, "#d4572e"]),
          wall.at(x, SHOP - 1, 0.65),
          [0.28, wall.turn, 0],
        )
        solid.box([wall.width / count - 0.9, 0.1, 0.7], SNOW, wall.at(x, SHOP - 0.84, 0.35), [
          0.28,
          wall.turn,
          0,
        ])
      }

      for (let floor = 0; floor < floors; floor++) {
        const y = SHOP + floor * 3
        for (let i = 0; i < bays; i++) {
          const x = ((i + 0.5) / bays - 0.5) * wall.width
          const roll = random.next()
          if (roll < 0.13) {
            // Climatiseur
            solid.box([1.05, 0.75, 0.5], "#8a7bb0", wall.at(x + 0.6, y + 0.35, 0.28), turn)
            solid.tube(0.27, 0.27, 0.06, INK, wall.at(x + 0.45, y + 0.36, 0.55), [
              Math.PI / 2,
              0,
              -wall.turn,
            ])
            solid.box([1.15, 0.09, 0.56], SNOW, wall.at(x + 0.6, y + 0.77, 0.28), turn)
          } else if (roll < 0.3) {
            // Balcon
            solid.box([bay * 0.86, 0.14, 1], PLUM, wall.at(x, y + 0.2, 0.5), turn)
            solid.box([bay * 0.86, 0.08, 0.08], "#a05a9a", wall.at(x, y + 1.15, 0.98), turn)
            for (let k = 0; k < 6; k++)
              solid.box(
                [0.05, 0.9, 0.05],
                "#7a4a86",
                wall.at(x + (k / 5 - 0.5) * bay * 0.84, y + 0.7, 0.98),
                turn,
              )
            solid.box([bay * 0.8, 0.07, 0.2], SNOW, wall.at(x, y + 1.22, 0.95), turn)
          }
        }
      }
      // Tuyaux et caissons
      for (let k = 0; k < 2; k++) {
        const x = (random.next() - 0.5) * wall.width * 0.92
        const top = random.range(b.height * 0.6, b.height)
        solid.tube(
          0.11,
          0.11,
          top - 1,
          random.pick(["#8a3a6a", "#4a5a9a", INK]),
          wall.at(x, top / 2 + 0.5, 0.16),
          undefined,
          1,
          6,
        )
      }
      // Filet de néon en haut de certains murs
      if (random.chance(0.4))
        glow.box([wall.width + 0.3, 0.09, 0.09], neon, wall.at(0, b.height - 0.5, 0.3), turn, 2)

      // Enseignes en drapeau, côté rues
      if (floors >= 3 && random.chance(0.62)) {
        const sign = SIGNS[signIndex % SIGNS.length]
        const index = signIndex++ % SIGNS.length
        const height = Math.min(floors * 2.2, sign.vertical ? 7 : 5.6)
        const width = height / 4
        const side = random.pick([-1, 1])
        const x = side * (wall.width / 2 - 1)
        const y = SHOP + 1.4 + height / 2
        solid.box([0.22, height, width], INK, wall.at(x, y, width / 2 + 0.35), turn)
        solid.box(
          [0.3, 0.12, width],
          SNOW,
          wall.at(x, y + height / 2 + 0.05, width / 2 + 0.35),
          turn,
        )
        solid.box([0.08, 0.08, 0.5], INK, wall.at(x, y + height * 0.35, 0.2), turn)
        const uv: [number, number, number, number] = [index / 8, 0, (index + 1) / 8, 1]
        for (const face of [-1, 1])
          signPanels.push(
            panel(
              wall.at(x + face * 0.13, y, width / 2 + 0.35),
              wall.turn + (face * Math.PI) / 2,
              width,
              height,
              uv,
            ),
          )
        const [gx, , gz] = wall.at(x, 0, 2.4)
        glows.push({ x: gx, z: gz, color: sign.color, size: 5.5 })
      }
      if (random.chance(0.7)) {
        const [gx, , gz] = wall.at((random.next() - 0.5) * wall.width * 0.6, 0, 2.2)
        glows.push({
          x: gx,
          z: gz,
          color: random.pick([AMBER, "#ff7a4a", PINK, CYAN]),
          size: random.range(4, 7),
        })
      }
    }
    roof(solid, glow, b, neon)
  }

  street(solid, glow, glows)

  const lit = (
    color: ReturnType<typeof facade>["map"],
    light: ReturnType<typeof facade>["glow"],
    gain: number,
  ) =>
    new MeshLambertMaterial({
      map: color,
      emissiveMap: light,
      emissive: "#ffffff",
      emissiveIntensity: gain,
      vertexColors: true,
    })
  facades.forEach((parts, style) => {
    const { map, glow: light } = facade(style)
    if (parts.length) city.add(new Mesh(mergeGeometries(parts), lit(map, light, 0.85)))
  })
  const front = shops()
  city.add(new Mesh(mergeGeometries(shopPanels), lit(front.map, front.glow, 0.95)))
  const neon = new MeshBasicMaterial({ map: signs() })
  neon.color.setScalar(1.7)
  city.add(new Mesh(mergeGeometries(signPanels), neon))
  city.add(new Mesh(solid.geometry(), painted()))
  city.add(new Mesh(glow.geometry(), new MeshBasicMaterial({ vertexColors: true })))

  city.add(skyline(), sky())
  return { city, street: wetGround(ground(EXTENT, glows)) }
}

/** Chaussée mouillée : le dessin du sol, plus le reflet étiré de la rue, surtout dans les flaques. */
function wetGround(map: Texture) {
  const material = new ShaderMaterial({
    uniforms: {
      map: { value: map },
      mirror: { value: null },
      matrix: { value: null },
      time: { value: 0 },
      haze: { value: new Color(HAZE) },
      density: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform mat4 matrix;
      varying vec4 place;
      varying vec2 at, vUv;
      varying float away;
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        at = world.xz;
        place = matrix * world;
        vec4 mv = viewMatrix * world;
        away = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map, mirror;
      uniform float time, density;
      uniform vec3 haze;
      varying vec4 place;
      varying vec2 at, vUv;
      varying float away;
      ${NOISE}
      void main() {
        vec3 base = texture2D(map, vUv).rgb;
        float wet = smoothstep(0.5, 0.6, fbm(at * vec2(0.13, 0.19) + 4.0));
        bool road = min(abs(at.x), abs(at.y)) < 10.2;
        wet *= road ? 1.0 : 0.35;
        vec2 uv = place.xy / place.w;
        float wave = noise(at * 2.6 + time * 0.35) - 0.5;
        uv += vec2(wave * 0.006, wave * 0.012) * (1.2 - wet * 0.8);
        // Asphalte rugueux : le reflet s'étire vers le bas. Flaque : il est net.
        float smear = mix(0.034, 0.003, wet);
        vec3 r = vec3(0.0);
        for (int i = 0; i < 6; i++) {
          float k = (float(i) + noise(at * 14.0 + float(i) * 7.0)) / 6.0 - 0.35;
          r += texture2D(mirror, uv + vec2(k * smear * 0.18, k * smear)).rgb;
        }
        r /= 6.0;
        vec3 c = base * mix(1.0, 0.5, wet) + r * mix(road ? 0.34 : 0.1, 0.85, wet);
        // Liseré clair au bord des flaques, comme au pinceau
        float rim = smoothstep(0.0, 0.25, wet) * smoothstep(0.6, 0.25, wet);
        c += vec3(0.55, 0.42, 0.85) * rim * (road ? 0.07 : 0.0);
        float fog = 1.0 - exp(-density * density * away * away);
        gl_FragColor = vec4(mix(c, haze, fog), 1.0);
      }`,
  })
  return new Mesh(new PlaneGeometry(EXTENT * 2, EXTENT * 2).rotateX(-Math.PI / 2), material)
}

function roof(solid: Batch, glow: Batch, b: Building, neon: string) {
  const random = seeded(Math.round(b.x * 7 + b.z * 131))
  const top = b.height
  solid.box([b.width + 0.5, 0.3, b.depth + 0.5], VIOLET, [b.x, top, b.z])
  solid.box([b.width - 0.3, 0.16, b.depth - 0.3], "#9a86c4", [b.x, top + 0.2, b.z])
  for (const s of [-1, 1]) {
    solid.box([b.width + 0.5, 0.6, 0.25], MAGENTA, [b.x, top + 0.4, b.z + (s * b.depth) / 2])
    solid.box([0.25, 0.6, b.depth + 0.5], MAGENTA, [b.x + (s * b.width) / 2, top + 0.4, b.z])
    solid.box([b.width + 0.5, 0.12, 0.34], SNOW, [b.x, top + 0.74, b.z + (s * b.depth) / 2])
    solid.box([0.34, 0.12, b.depth + 0.5], SNOW, [b.x + (s * b.width) / 2, top + 0.74, b.z])
  }
  const corner = (sx: number, sz: number, dx: number, dz: number): Vec => [
    b.x + sx * (b.width / 2 - dx),
    top,
    b.z + sz * (b.depth / 2 - dz),
  ]
  // Le centre reste libre : des étoiles s'y posent.
  const [ax, , az] = corner(-1, -1, 2, 2)
  if (random.chance(0.55)) {
    // Château d'eau
    for (const [dx, dz] of [
      [-0.7, -0.7],
      [0.7, -0.7],
      [0.7, 0.7],
      [-0.7, 0.7],
    ])
      solid.box([0.14, 1.6, 0.14], INK, [ax + dx, top + 0.9, az + dz])
    solid.tube(1.25, 1.25, 2, "#a03a5a", [ax, top + 2.6, az], undefined, 1, 14)
    solid.tube(1.29, 1.29, 0.14, INK, [ax, top + 2.4, az], undefined, 1, 14)
    solid.tube(0.05, 1.45, 0.85, SNOW, [ax, top + 4, az], undefined, 1, 14)
  } else {
    // Édicule et son néon
    solid.box([2.8, 2.2, 2.4], "#5a3a86", [ax, top + 1.2, az])
    solid.box([3, 0.2, 2.6], SNOW, [ax, top + 2.4, az])
    glow.box([0.7, 1.4, 0.06], AMBER, [ax, top + 1, az + 1.22], undefined, 1.3)
  }
  const [cx, , cz] = corner(1, 1, 1.6, 1.5)
  solid.box([1.9, 1.3, 1.5], "#7a6aa8", [cx, top + 0.9, cz])
  solid.tube(0.5, 0.5, 0.08, INK, [cx, top + 0.95, cz + 0.78], [Math.PI / 2, 0, 0])
  solid.box([1.96, 0.14, 1.56], SNOW, [cx, top + 1.6, cz])
  const [mx, , mz] = corner(1, -1, 0.8, 0.8)
  solid.tube(0.04, 0.07, 5, INK, [mx, top + 2.6, mz], undefined, 1, 5)
  solid.box([1.4, 0.05, 0.05], INK, [mx, top + 4.4, mz])
  solid.box([0.9, 0.05, 0.05], INK, [mx, top + 3.9, mz])
  glow.ball(0.13, PINK, [mx, top + 5.15, mz], 3)
  if (random.chance(0.5))
    glow.box(
      [0.08, 1.8, 0.08],
      neon,
      [...corner(-1, 1, 0.1, 0.1)].map((v, i) => (i === 1 ? v + 1.2 : v)) as unknown as Vec,
      undefined,
      2,
    )
}

function street(solid: Batch, glow: Batch, glows: Glow[]) {
  const random = seeded(12)
  // Lampadaires le long des deux avenues
  for (const along of [-66, -54, -34, -22, 22, 34, 54, 66])
    for (const side of [-1, 1])
      for (const cross of [false, true]) {
        const p = (across: number, y: number, dx = 0): Vec =>
          cross ? [along + dx, y, side * across] : [side * across, y, along + dx]
        const size = (across: number, y: number, long: number): Vec =>
          cross ? [long, y, across] : [across, y, long]
        solid.tube(0.08, 0.13, 6, INK, p(11.4, 3), undefined, 1, 8)
        solid.box(size(1.9, 0.1, 0.1), INK, p(10.5, 5.95))
        solid.box(size(1.25, 0.18, 0.42), INK, p(9.9, 5.88))
        solid.box(size(1.25, 0.08, 0.44), SNOW, p(9.9, 6.02))
        glow.box(size(1.1, 0.06, 0.32), CREAM, p(9.9, 5.77), undefined, 2.2)
        const [x, , z] = p(9.6, 0)
        glows.push({ x, z, color: AMBER, size: 6.5 })
      }
  // Câbles et guirlandes au-dessus des avenues
  for (const z of [-62, -52, -30, -19, 19, 27, 38, 52, 64]) {
    const y = random.range(10.5, 12.5)
    for (let k = 0; k < 3; k++)
      solid.cable(
        [-13, y + random.range(-1, 1.5), z + random.range(-1, 1)],
        [13, y + random.range(-1, 1.5), z + random.range(-2, 2)],
        random.range(0.7, 2.2),
        INK,
      )
    const bulbs = 15
    for (let i = 1; i < bulbs; i++) {
      const t = i / bulbs
      glow.ball(
        0.13,
        [AMBER, PINK, CYAN, CREAM][i % 4],
        [-13 + 26 * t, y - 1.8 * 4 * t * (1 - t) - 0.1, z],
        2.4,
      )
    }
    solid.cable([-13, y, z], [13, y, z], 1.8, INK, 0.03)
  }
  for (const x of [-60, -36, -22, 22, 36, 60])
    for (let k = 0; k < 3; k++)
      solid.cable(
        [x + random.range(-1, 1), random.range(9, 12), -13],
        [x + random.range(-1, 1), random.range(9, 12), 13],
        random.range(0.8, 2),
        INK,
      )

  // Voie aérienne
  solid.box([260, 0.7, TRAIN.width], "#6a3a78", [0, TRAIN.y - 0.4, TRAIN.z])
  for (const s of [-1, 1]) {
    solid.box([260, 0.9, 0.16], MAGENTA, [0, TRAIN.y + 0.3, TRAIN.z + s * 1.95])
    solid.box([260, 0.1, 0.24], SNOW, [0, TRAIN.y + 0.8, TRAIN.z + s * 1.95])
    glow.box([260, 0.08, 0.06], CYAN, [0, TRAIN.y - 0.5, TRAIN.z + s * 2.03], undefined, 1.7)
  }
  for (let x = -96; x <= 96; x += 16)
    for (const s of [-1, 1])
      solid.box([0.7, TRAIN.y - 0.7, 0.7], "#54306c", [
        x + 3,
        (TRAIN.y - 0.7) / 2,
        TRAIN.z + s * 1.5,
      ])

  // Aux quatre coins de la place
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * 11.6
      const z = sz * 11.6
      solid.tube(0.09, 0.12, 4.6, INK, [x, 2.3, z], undefined, 1, 8)
      solid.box([0.5, 1.4, 0.4], INK, [x, 4.2, z + 0.1])
      glow.ball(0.17, sx * sz > 0 ? "#3dffa0" : "#ff3a5a", [x, sx * sz > 0 ? 3.8 : 4.6, z + 0.3], 3)
      solid.box([0.6, 0.1, 0.5], SNOW, [x, 4.95, z + 0.1])
      // Distributeurs de boissons
      for (let k = 0; k < 2; k++) {
        const vx = sx * (14.5 + k * 1.25)
        solid.box([1.1, 2.1, 0.8], k ? TEAL : MAGENTA, [vx, 1.05, sz * 12.4])
        solid.box([1.16, 0.1, 0.86], SNOW, [vx, 2.15, sz * 12.4])
        glow.box(
          [0.9, 1, 0.04],
          k ? CYAN : CREAM,
          [vx, 1.45, sz * 12.4 - sz * 0.41],
          undefined,
          1.1,
        )
        glow.box(
          [0.9, 1, 0.04],
          k ? CYAN : CREAM,
          [vx, 1.45, sz * 12.4 + sz * 0.41],
          undefined,
          1.1,
        )
      }
    }
  // Échoppes de nouilles, avec lanternes et vapeur lumineuse
  for (const [x, z] of [
    [-11.2, 17.5],
    [11.2, -18],
    [11.4, 40],
  ] as const) {
    solid.box([2.2, 1, 4], "#8a3a3a", [x, 0.5, z])
    solid.box([2.3, 0.1, 4.2], "#d08a5a", [x, 1.05, z])
    for (const a of [-1, 1])
      for (const b of [-1.9, 1.9]) solid.box([0.1, 2.9, 0.1], INK, [x + a, 1.45, z + b])
    solid.box([3, 0.14, 4.9], "#d4472e", [x, 2.95, z], [0, 0, 0.1 * Math.sign(x)])
    solid.box([2.6, 0.14, 4.4], SNOW, [x, 3.07, z], [0, 0, 0.1 * Math.sign(x)])
    for (let k = -2; k <= 2; k++) {
      glow.ball(
        0.24,
        k % 2 ? "#ff5a3a" : AMBER,
        [x - Math.sign(x) * 1.35, 2.45, z + k * 0.95],
        1.7,
        1.25,
      )
      solid.tube(0.13, 0.13, 0.06, INK, [x - Math.sign(x) * 1.35, 2.78, z + k * 0.95])
    }
    glow.box([1.6, 0.05, 3.4], CREAM, [x, 2.75, z], undefined, 1.4)
    glows.push({ x: x - Math.sign(x) * 1.5, z, color: "#ff8a4a", size: 6 })
  }
  // Cônes, bancs, tas de neige
  for (let i = 0; i < 26; i++) {
    const s = random.pick([-1, 1])
    const z = random.pick([-1, 1]) * random.range(15, 70)
    const [x, zz] = random.chance(0.5) ? [s * 12.2, z] : [z, s * 12.2]
    const kind = i % 3
    if (kind === 0) {
      solid.tube(0.04, 0.26, 0.75, "#ff6a3a", [x, 0.4, zz], undefined, 1, 10)
      solid.tube(0.12, 0.17, 0.14, SNOW, [x, 0.48, zz], undefined, 1, 10)
      solid.box([0.6, 0.06, 0.6], "#ff6a3a", [x, 0.03, zz])
    } else if (kind === 1) solid.ball(random.range(0.5, 0.95), SNOW, [x, 0, zz], 1, 0.5)
    else {
      solid.box([0.9, 1.15, 0.7], "#5a4a96", [x, 0.6, zz])
      solid.box([0.96, 0.1, 0.76], SNOW, [x, 1.2, zz])
    }
  }
}

/** Tours lointaines, noyées dans la brume. */
function skyline() {
  const random = seeded(8)
  const solid = new Batch()
  const glow = new Batch()
  for (let i = 0; i < 90; i++) {
    const angle = (i / 90) * Math.PI * 2 + random.range(-0.03, 0.03)
    const r = random.range(100, 165)
    const width = random.range(9, 20)
    const height = random.range(26, 44) + (r - 100) * 0.55
    const x = Math.sin(angle) * r
    const z = Math.cos(angle) * r
    solid.box(
      [width, height, width],
      random.pick([VIOLET, WINE, "#6a2a5e"]),
      [x, height / 2, z],
      [0, angle, 0],
    )
    solid.box([width * 0.5, 5, width * 0.5], WINE, [x, height + 2, z], [0, angle, 0])
    const face = width / 2 + 0.1
    for (let k = 0; k < 13; k++) {
      const a = random.range(-0.42, 0.42) * width
      const y = random.range(8, height - 2)
      glow.box(
        [1.3, 1, 0.1],
        random.pick([AMBER, PINK, CREAM, CYAN]),
        [
          x - Math.sin(angle) * face + Math.cos(angle) * a,
          y,
          z - Math.cos(angle) * face - Math.sin(angle) * a,
        ],
        [0, angle, 0],
        1.3,
      )
    }
  }
  const group = new Group()
  group.add(new Mesh(solid.geometry(), painted()))
  group.add(new Mesh(glow.geometry(), new MeshBasicMaterial({ vertexColors: true })))
  return group
}

function sky() {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      low: { value: new Color("#8a2c70") },
      high: { value: new Color("#2a2a7a") },
      cloud: { value: new Color("#ff7aa8") },
      time: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 dir;
      void main() {
        dir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 low, high, cloud;
      uniform float time;
      varying vec3 dir;
      ${NOISE}
      void main() {
        vec3 d = normalize(dir);
        float h = max(d.y, 0.0);
        vec3 c = mix(low, high, smoothstep(0.12, 0.75, h));
        vec2 p = d.xz / (h + 0.25) * 2.2 + time * 0.012;
        float n = fbm(p);
        // Nuages peints : deux aplats, une crête claire
        float body = smoothstep(0.5, 0.54, n) * smoothstep(0.08, 0.2, h);
        float crest = smoothstep(0.6, 0.63, n) * smoothstep(0.1, 0.3, h);
        c = mix(c, mix(low, cloud, 0.5), body * 0.85);
        c = mix(c, cloud, crest * 0.85);
        vec2 cell = floor(d.xz / (h + 0.3) * 60.0);
        c += step(0.993, hash(cell)) * (1.0 - body) * smoothstep(0.35, 0.7, h) * 0.6;
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
  const dome = new Mesh(new SphereGeometry(230, 48, 24), material)
  dome.renderOrder = -1
  dome.onBeforeRender = () => {
    material.uniforms.time.value = performance.now() / 1000
  }
  return dome
}
