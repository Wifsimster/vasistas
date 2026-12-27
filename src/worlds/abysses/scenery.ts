import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three"
import { Batch } from "../../world/build"
import { NOISE } from "../../world/glsl"
import { glowing } from "../../world/motion"
import { painted } from "../../world/paint"
import { AMBER, CYAN, INK, PINK } from "../../world/palette"
import { seeded } from "../../world/random"
import { branch, grow, lathe, lump, warp, wobble } from "../../world/shapes"
import { CHIMNEYS, COLUMNS, KELP, seabed, TOWERS, WRECK } from "./plan"

const CORALS = [
  ["#a01f5c", "#ff5f8f"],
  ["#c23a24", "#ffa04a"],
  ["#4a2ab0", "#b88aff"],
  ["#0a8088", "#5affdc"],
  ["#a02a9a", "#ff8ad8"],
  ["#c07018", "#ffe07a"],
] as const

/** Sable, avec le réseau de lumière que dessinent les vagues. */
function sand(fog: { color: string; density: number }) {
  const geometry = warp(new PlaneGeometry(300, 300, 150, 150).rotateX(-Math.PI / 2), (p) => {
    p.y = seabed(p.x, p.z)
  })
  return new Mesh(
    geometry,
    new ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        haze: { value: new Color(fog.color) },
        density: { value: fog.density },
      },
      vertexShader: /* glsl */ `
        varying vec3 at, n;
        varying float away;
        void main() {
          at = position;
          n = normal;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          away = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float time, density;
        uniform vec3 haze;
        varying vec3 at, n;
        varying float away;
        ${NOISE}
        float web(vec2 p) {
          float v = 0.0;
          for (int i = 0; i < 3; i++) {
            p = mat2(0.8, 0.6, -0.6, 0.8) * p * 1.3 + 3.7;
            v = max(v, 1.0 - abs(noise(p + time * 0.35) - noise(p * 1.2 - time * 0.28 + 9.0)) * 5.0);
          }
          return v;
        }
        void main() {
          float ripples = sin((at.x * 0.8 + at.z * 1.5 + fbm(at.xz * 0.25) * 9.0) * 1.7);
          vec3 c = mix(vec3(0.02, 0.05, 0.16), vec3(0.07, 0.17, 0.33), 0.5 + 0.5 * dot(normalize(n), normalize(vec3(-0.6, 0.55, 0.5))));
          c = mix(c, vec3(0.34, 0.09, 0.38), smoothstep(0.42, 0.62, fbm(at.xz * 0.07)) * 0.7);
          c *= 0.9 + smoothstep(0.55, 0.75, ripples) * 0.28;
          c += vec3(0.16, 0.5, 0.52) * smoothstep(0.74, 1.0, web(at.xz * 0.2)) * 0.34 * smoothstep(92.0, 60.0, length(at.xz));
          // Le phare éclaire le sable autour de lui
          float d = length(at.xz);
          c += vec3(0.75, 0.36, 0.12) * exp(-d * 0.11) * 0.5;
          float fog = 1.0 - exp(-density * density * away * away);
          gl_FragColor = vec4(mix(c, haze, fog), 1.0);
        }`,
    }),
  )
}

function corals(solid: Batch, glow: Batch) {
  const random = seeded(17)
  const up = new Vector3(0, 1, 0)

  /** Le courant balance ce qui suit, depuis sa base ; `stop` rend le décor rigide. */
  const flow = (from: number, softness: number) => {
    solid.bend = glow.bend = (y) => Math.max(y - from, 0) * softness
  }
  const stop = () => {
    solid.bend = glow.bend = undefined
  }

  /** Corail branchu aux bouts lumineux. */
  const bush = (
    x: number,
    z: number,
    size: number,
    tone: readonly [string, string],
    y = seabed(x, z),
  ) => {
    const { limbs, tips } = grow(random, {
      start: new Vector3(x, y - 0.3, z),
      direction: up,
      length: size,
      radius: size * 0.17,
      levels: 3,
      split: 3,
      spread: 0.85,
      lift: 0.5,
    })
    flow(y, 0.05)
    for (const l of limbs) solid.shaded(branch(l.points, l.from, l.to, 6, 5), tone[0], tone[1])
    for (const t of tips) glow.ball(size * 0.075, tone[1], t.toArray(), 1.4)
    stop()
  }
  /** Éventail de mer. */
  const fan = (x: number, z: number, size: number, tone: readonly [string, string]) => {
    const y = seabed(x, z)
    const turn = random.range(0, 3)
    flow(y, 0.11)
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.21
      const tip = new Vector3(
        Math.sin(a) * size * Math.cos(turn),
        y + Math.cos(a) * size * random.range(0.85, 1.05),
        Math.sin(a) * size * Math.sin(turn),
      ).add(new Vector3(x, 0, z))
      const mid = new Vector3(x, y + size * 0.4, z).lerp(tip, 0.35)
      solid.shaded(
        branch([new Vector3(x, y - 0.2, z), mid, tip], size * 0.05, size * 0.02, 4, 5),
        tone[0],
        tone[1],
      )
    }
    for (let k = 1; k <= 3; k++) {
      const arc = new TorusGeometry(size * k * 0.27, size * 0.018, 4, 14, 2.1)
        .rotateZ(Math.PI / 2 - 1.05)
        .rotateY(-turn)
        .translate(x, y, z)
      solid.shaded(arc, tone[0], tone[1])
    }
    stop()
  }
  /** Éponges en tuyaux. */
  const pipes = (x: number, z: number, size: number, tone: readonly [string, string]) => {
    for (let i = 0; i < 6; i++) {
      const a = random.range(0, 6.3)
      const r = i ? random.range(0.25, 0.5) * size : 0
      const h = size * random.range(0.7, 1.7)
      const w = size * random.range(0.13, 0.2)
      const px = x + Math.cos(a) * r
      const pz = z + Math.sin(a) * r
      const y = seabed(px, pz) - 0.3
      solid.shaded(
        lathe(
          [
            [w * 0.7, 0],
            [w * 0.85, h * 0.5],
            [w * 1.15, h],
            [w * 0.85, h],
            [w * 0.7, h * 0.75],
          ],
          10,
        ).translate(px, y, pz),
        tone[0],
        tone[1],
      )
      glow.tube(w * 0.8, w * 0.8, 0.05, tone[1], [px, y + h * 0.9, pz], undefined, 1.1, 10)
    }
  }
  /** Anémone : couronne de tentacules. */
  const anemone = (x: number, z: number, size: number, tone: readonly [string, string]) => {
    const y = seabed(x, z)
    solid.shaded(
      lathe(
        [
          [size * 0.45, -0.2],
          [size * 0.35, size * 0.3],
          [size * 0.5, size * 0.5],
          [0, size * 0.52],
        ],
        12,
      ).translate(x, y, z),
      tone[0],
      tone[0],
    )
    flow(y + size * 0.5, 0.34)
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4
      const r = size * 0.45 * Math.sqrt(i / 18)
      const root = new Vector3(x + Math.cos(a) * r, y + size * 0.5, z + Math.sin(a) * r)
      const tip = root
        .clone()
        .add(
          new Vector3(
            Math.cos(a) * size * 0.6,
            size * random.range(0.5, 0.9),
            Math.sin(a) * size * 0.6,
          ),
        )
      const mid = root
        .clone()
        .lerp(tip, 0.5)
        .add(new Vector3(0, size * 0.22, 0))
      solid.shaded(branch([root, mid, tip], size * 0.055, size * 0.03, 5, 5), tone[0], tone[1])
      glow.ball(size * 0.06, tone[1], tip.toArray(), 1.6)
    }
    stop()
  }

  // Grands coraux
  for (const [i, t] of TOWERS.entries()) {
    const y = seabed(t.x, t.z)
    const tone = CORALS[i % CORALS.length]
    if (t.kind === 0) {
      // Pilier rocheux couvert de buissons
      const rock = warp(new CylinderGeometry(t.r * 0.4, t.r * 0.85, t.h + 1, 11, 9), (p) => {
        const k = 1 + wobble(p, 0.9, i) * 0.4
        p.x *= k
        p.z *= k
      }).translate(t.x, y + t.h / 2 - 0.5, t.z)
      solid.shaded(rock.toNonIndexed(), "#4a34a0", "#8a74e0")
      for (let k = 0; k < 7; k++) {
        const a = k * 2.2
        const q = (k + 0.5) / 7
        const r = t.r * (0.8 - q * 0.42)
        bush(
          t.x + Math.cos(a) * r,
          t.z + Math.sin(a) * r,
          random.range(0.8, 1.5),
          CORALS[(i + k) % CORALS.length],
          y + q * t.h,
        )
      }
      bush(t.x, t.z, 1.4, tone, y + t.h - 0.2)
    } else if (t.kind === 1) {
      // Corail en plateaux
      solid.shaded(
        branch(
          [
            new Vector3(t.x, y - 1, t.z),
            new Vector3(t.x + 0.3, y + t.h * 0.5, t.z),
            new Vector3(t.x, y + t.h, t.z),
          ],
          t.r * 0.42,
          t.r * 0.24,
          9,
        ),
        tone[0],
        tone[0],
      )
      const plates = Math.max(3, Math.round(t.h / 2.3))
      for (let k = 0; k < plates; k++) {
        const q = (k + 1) / plates
        const r = t.r * (1.05 - q * 0.35) * random.range(0.85, 1.1)
        const a = k * 2.4
        const plate = warp(
          lathe(
            [
              [0, -0.5],
              [r * 0.6, -0.12],
              [r, 0.22],
              [r * 0.95, 0.34],
              [r * 0.5, 0.1],
              [0, 0],
            ],
            22,
          ),
          (p) => {
            const l = Math.hypot(p.x, p.z) / r
            p.y += Math.sin(Math.atan2(p.z, p.x) * 7 + k) * 0.14 * l
          },
        ).translate(
          t.x + Math.cos(a) * t.r * 0.25,
          y + q * t.h - 0.3,
          t.z + Math.sin(a) * t.r * 0.25,
        )
        solid.shaded(plate, tone[0], tone[1])
        for (let j = 0; j < 9; j++) {
          const b = (j / 9) * 6.28 + k
          glow.ball(
            0.09,
            tone[1],
            [
              t.x + Math.cos(a) * t.r * 0.25 + Math.cos(b) * r * 0.97,
              y + q * t.h + 0.02,
              t.z + Math.sin(a) * t.r * 0.25 + Math.sin(b) * r * 0.97,
            ],
            2,
          )
        }
      }
    } else {
      const { limbs, tips } = grow(random, {
        start: new Vector3(t.x, y - 0.5, t.z),
        direction: up,
        length: t.h * 0.42,
        radius: t.r * 0.3,
        levels: 4,
        split: 3,
        spread: 0.62,
        lift: 0.6,
      })
      for (const l of limbs) solid.shaded(branch(l.points, l.from, l.to, 7, 6), tone[0], tone[1])
      for (const p of tips) glow.ball(0.16, tone[1], p.toArray(), 1.8)
    }
  }
  // Jardins au sol, plus denses autour du phare et de l'allée
  for (let i = 0; i < 420; i++) {
    const a = random.range(0, 6.3)
    const d = 10 + random.next() * 72
    const x = Math.cos(a) * d
    const z = Math.sin(a) * d
    if (Math.abs(x) < 4.8 && z > 0) continue
    if (Math.hypot(x - WRECK.x, z - WRECK.z) < 9) continue
    const size = random.range(0.8, 2.5) * (Math.abs(x) < 8 && z > 0 ? 0.65 : 1)
    const tone = random.pick(CORALS)
    const kind = random.next()
    if (kind < 0.36) bush(x, z, size, tone)
    else if (kind < 0.52) fan(x, z, size * 1.7, tone)
    else if (kind < 0.7) pipes(x, z, size, tone)
    else if (kind < 0.82) anemone(x, z, size * 0.9, tone)
    else
      solid.shaded(
        lump(size, 2, 0.35, i, 0.7).translate(x, seabed(x, z) + size * 0.1, z),
        "#4030a0",
        "#8070d0",
      )
  }
  // Bordure de l'allée
  for (let i = 0; i < 64; i++) {
    const s = i % 2 ? 1 : -1
    const z = 12 + (i / 64) * 56 + random.range(-0.6, 0.6)
    const x = s * random.range(5, 7)
    const tone = random.pick(CORALS)
    const kind = random.next()
    if (kind < 0.4) bush(x, z, random.range(0.6, 1.2), tone)
    else if (kind < 0.7) anemone(x, z, random.range(0.6, 1), tone)
    else pipes(x, z, random.range(0.6, 1.1), tone)
  }
  // Étoiles de mer
  for (let i = 0; i < 50; i++) {
    const x = random.range(-50, 50)
    const z = random.range(-50, 60)
    if (Math.hypot(x, z) < 10) continue
    for (let k = 0; k < 5; k++) {
      const arm = new ConeGeometry(0.14, 0.62, 5)
        .rotateX(Math.PI / 2)
        .translate(0, 0, 0.28)
        .rotateY((k / 5) * Math.PI * 2 + i)
      solid.shaded(arm.translate(x, seabed(x, z) + 0.1, z), "#d4472e", "#ff8a5a")
    }
  }
}

/** L'épave : quille, membrures, bordages arrachés, mât brisé et cabine encore éclairée. */
function wreck(solid: Batch, glow: Batch) {
  const { x, z, length, width, turn } = WRECK
  const y = seabed(x, z)
  const cos = Math.cos(turn)
  const sin = Math.sin(turn)
  const lean = 0.2
  /** Repère du navire : u vers la proue, v vers le haut, w vers bâbord. */
  const at = (u: number, v: number, w: number): [number, number, number] => {
    const vv = v * Math.cos(lean) - w * Math.sin(lean)
    const ww = w * Math.cos(lean) + v * Math.sin(lean)
    return [x + u * cos + ww * sin, y + vv + 0.2, z - u * sin + ww * cos]
  }
  const beam = (t: number) =>
    (width / 2) * Math.max(0.05, 1 - Math.abs(t) ** 2.6) * (t < 0 ? 1 : 0.96)
  const sheer = (t: number) => 6.4 + t * t * 2.6
  const random = seeded(3)
  const V = (p: [number, number, number]) => new Vector3(...p)
  const side = (t: number, k: number, s: number) =>
    at(
      (t * length) / 2,
      0.2 + sheer(t) * k ** 1.5,
      s * beam(t) * Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.5),
    )
  solid.shaded(
    branch(
      [
        V(at(-length / 2, 0.4, 0)),
        V(at(0, -0.3, 0)),
        V(at(length / 2, 1.2, 0)),
        V(at(length / 2 + 2, 7, 0)),
      ],
      0.45,
      0.35,
      6,
    ),
    "#3a1f4a",
    "#6a3a5a",
  )
  for (let i = 0; i <= 14; i++) {
    const t = -0.96 + (i / 14) * 1.9
    for (const s of [-1, 1])
      solid.shaded(
        branch(
          [0, 0.25, 0.5, 0.75, 1].map((k) => V(side(t, k, s))),
          0.26,
          0.17,
          5,
          10,
        ),
        "#4a2550",
        "#8a4a5a",
      )
  }
  // Bordages : il en manque, on voit et on passe à travers.
  for (let row = 0; row < 9; row++)
    for (const s of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const hole = s > 0 ? i > 2 && i < 6 && row > 1 && row < 7 : i > 4 && i < 7 && row > 3
        if (hole || random.chance(0.12)) continue
        const t0 = -0.96 + (i / 9) * 1.9
        const pts = [0, 0.5, 1].map((q) => V(side(t0 + q * (1.9 / 9) * 1.02, (row + 0.6) / 9, s)))
        const plank = new BoxGeometry(pts[0].distanceTo(pts[2]) + 0.1, 0.72, 0.16)
        const o = new Object3D()
        o.position.copy(pts[1])
        const along = pts[2].clone().sub(pts[0]).normalize()
        const high = V(side(t0 + 0.1, Math.min(1, (row + 1.1) / 9), s))
          .sub(V(side(t0 + 0.1, (row + 0.1) / 9, s)))
          .normalize()
        const out = new Vector3().crossVectors(along, high).normalize()
        o.matrix.makeBasis(along, new Vector3().crossVectors(out, along), out).setPosition(pts[1])
        solid.shaded(
          plank.applyMatrix4(o.matrix),
          random.pick(["#5a2f4a", "#4a2a5a", "#6a3444"]),
          random.pick(["#a05a52", "#8a4a62", "#b06a50"]),
        )
      }
  // Pont en partie effondré et cabine
  for (let i = 0; i < 13; i++)
    if (![4, 5, 6, 9].includes(i))
      solid.box(
        [length / 14, 0.2, beam(-0.9 + (i / 13) * 1.8) * 1.85],
        "#7a4452",
        at((-0.9 + (i / 13) * 1.8) * (length / 2), 5.9, 0),
        [-lean, turn, 0],
      )
  solid.box([6, 3.4, 6.4], "#7a3a52", at(-length / 2 + 4.6, 7.7, 0), [-lean, turn, 0])
  solid.box([6.8, 0.35, 7.2], "#a0555a", at(-length / 2 + 4.6, 9.5, 0), [-lean, turn, 0])
  for (const w of [-1.9, 0, 1.9]) {
    glow.box([0.1, 1.3, 1.1], AMBER, at(-length / 2 + 1.55, 7.9, w), [-lean, turn, 0], 1.6)
    glow.box([0.1, 1.3, 1.1], AMBER, at(-length / 2 + 7.65, 7.9, w), [-lean, turn, 0], 1.6)
    glow.box(
      [1.1, 1.3, 0.1],
      AMBER,
      at(-length / 2 + 4.6 + w * 0.8, 7.9, 3.25),
      [-lean, turn, 0],
      1.6,
    )
    glow.box(
      [1.1, 1.3, 0.1],
      AMBER,
      at(-length / 2 + 4.6 + w * 0.8, 7.9, -3.25),
      [-lean, turn, 0],
      1.6,
    )
  }
  solid.shaded(
    branch([V(at(2, 0, 0)), V(at(2.4, 9, 0)), V(at(3.6, 17, 0.5))], 0.42, 0.26, 7),
    "#4a2550",
    "#9a5a5a",
  )
  solid.shaded(
    branch([V(at(1.6, 12, -5.5)), V(at(3, 13, 0)), V(at(3.6, 12.4, 5.5))], 0.2, 0.2, 5),
    "#6a3a52",
    "#9a5a5a",
  )
  for (const w of [-4, -1.5, 1.5, 4])
    solid.cable(at(3, 12.8, w), at(-9, 6.2, w * 1.1), 0.8, INK, 0.05)
  // Voile en lambeaux
  const sail = warp(new PlaneGeometry(8.4, 6, 10, 8), (p) => {
    p.z = Math.sin(p.x * 0.6) * 0.5 - (3 - p.y) * 0.16
    p.y += p.y < -1 ? Math.sin(p.x * 3.1) * 0.8 : 0
  }).rotateY(Math.PI / 2)
  sail
    .rotateX(-lean)
    .rotateY(turn)
    .translate(...at(3.2, 9.6, 0))
  solid.shaded(sail, "#7a5a9a", "#d8b8d8")
  // Coffre ouvert
  solid.box([1.8, 0.9, 1.1], "#8a4a2e", at(8, 0.9, 0), [-lean, turn, 0])
  for (let i = 0; i < 22; i++)
    glow.ball(
      0.13,
      AMBER,
      at(8 + random.range(-0.8, 0.8), 1.45 + random.next() * 0.25, random.range(-0.45, 0.45)),
      1.3,
    )
}

function ruins(solid: Batch, glow: Batch) {
  for (const [i, c] of COLUMNS.entries()) {
    const y = seabed(c.x, c.z)
    const h = c.h - y
    solid.box([2.4, 0.8, 2.4], "#6a5aa0", [c.x, y + 0.2, c.z])
    solid.shaded(
      new CylinderGeometry(0.78, 0.9, h, 12).translate(c.x, y + h / 2, c.z),
      "#3f3580",
      "#a08fd0",
    )
    for (let k = 0; k < 12; k += 2) {
      const a = (k / 12) * Math.PI * 2
      solid.box([0.12, h * 0.94, 0.12], "#2f2768", [
        c.x + Math.cos(a) * 0.86,
        y + h / 2,
        c.z + Math.sin(a) * 0.86,
      ])
    }
    if (c.h < 6) continue
    solid.box([2.2, 0.6, 2.2], "#b0a0dc", [c.x, c.h - 0.1, c.z])
    // Lanterne accrochée côté allée
    const s = -Math.sign(c.x)
    solid.box([1.4, 0.1, 0.1], INK, [c.x + s * 1.4, 7.6, c.z])
    solid.tube(0.03, 0.03, 0.8, INK, [c.x + s * 2, 7.2, c.z])
    glow.ball(0.36, i % 3 ? CYAN : PINK, [c.x + s * 2, 6.6, c.z], 1.7, 1.2)
    solid.tube(0.24, 0.24, 0.1, INK, [c.x + s * 2, 7.05, c.z])
  }
  // Arches de l'allée
  for (const z of [16, 26, 46]) {
    solid.shaded(
      new TorusGeometry(8, 0.62, 7, 26, Math.PI).translate(0, 11, z),
      "#6a5aa8",
      "#c0b0e8",
    )
    glow.ball(0.55, AMBER, [0, 17.6, z], 1.6, 1.25)
  }
  // Dalles disjointes de l'ancienne rue
  const random = seeded(9)
  for (let z = 11; z < 74; z += 2.1)
    for (let x = -3.6; x <= 3.7; x += 2.4) {
      if (random.chance(0.22)) continue
      const px = x + random.range(-0.2, 0.2)
      solid.box(
        [2.1, 0.3, 1.8],
        random.pick(["#4a4290", "#5a4a98", "#3f3a84"]),
        [px, seabed(px, z) + 0.05, z],
        [random.range(-0.05, 0.05), random.range(-0.08, 0.08), random.range(-0.05, 0.05)],
      )
    }
}

function chimneys(solid: Batch, glow: Batch) {
  for (const [i, c] of CHIMNEYS.entries()) {
    const y = seabed(c.x, c.z)
    const cone = warp(new CylinderGeometry(c.r * 0.34, c.r, c.h - y + 1, 13, 12, true), (p) => {
      const k = 1 + wobble(p, 0.8, i * 5) * 0.28
      p.x *= k
      p.z *= k
    }).translate(c.x, (c.h + y) / 2 - 0.5, c.z)
    solid.shaded(cone.toNonIndexed(), "#1c1440", "#6a3a6a")
    glow.tube(c.r * 0.31, c.r * 0.31, 0.2, "#ff6a2a", [c.x, c.h - 0.5, c.z], undefined, 2.4, 13)
    const random = seeded(i + 70)
    // Fissures de braise
    for (let k = 0; k < 9; k++) {
      const a = random.range(0, 6.3)
      const q = random.range(0.12, 0.85)
      const r = c.r * (1 - q * 0.62) * 1.04
      const h = random.range(0.9, 2.4)
      const p0 = new Vector3(c.x + Math.cos(a) * r, y + q * (c.h - y), c.z + Math.sin(a) * r)
      const p1 = p0
        .clone()
        .add(new Vector3(random.range(-0.3, 0.3), h, random.range(-0.3, 0.3)))
        .sub(new Vector3(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3))
      glow.shaded(
        branch(
          [
            p0,
            p0
              .clone()
              .lerp(p1, 0.5)
              .add(new Vector3(0.18, 0, 0.12)),
            p1,
          ],
          0.12,
          0.04,
          4,
          4,
        ),
        "#ff3a1a",
        "#ffb43a",
        1.8,
      )
    }
  }
}

/** Algues géantes qui ondulent. */
function kelp() {
  const random = seeded(33)
  const ribbon = new PlaneGeometry(1, 1, 2, 22).translate(0, 0.5, 0)
  const material = new MeshLambertMaterial({
    side: DoubleSide,
    emissive: "#0a4a3a",
    emissiveIntensity: 0.7,
  })
  const time = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time
    shader.vertexShader = `uniform float time;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      /* glsl */ `
      vec3 transformed = position;
      float h = position.y;
      vec4 root = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      // Largeur en feuilles, pointe effilée
      transformed.x *= (0.55 + 0.45 * abs(sin(h * 26.0))) * smoothstep(1.02, 0.7, h);
      transformed.x += sin(time * 0.8 + h * 5.0 + root.x) * 1.9 * h * h;
      transformed.z += (cos(time * 0.65 + h * 4.0 + root.z) * 2.2 + 0.6) * h * h + abs(position.x) * 0.35;`,
    )
  }
  const count = 260
  const mesh = new InstancedMesh(ribbon, material, count)
  mesh.frustumCulled = false
  const o = new Object3D()
  const tone = new Color()
  for (let i = 0; i < count; i++) {
    const forest = i < 190
    const a = random.range(0, 6.3)
    const d = forest ? Math.sqrt(random.next()) * KELP.r : random.range(20, 80)
    const x = forest ? KELP.x + Math.cos(a) * d : Math.cos(a) * d
    const z = forest ? KELP.z + Math.sin(a) * d : Math.sin(a) * d
    if (!forest && Math.abs(x) < 7 && z > 0) continue
    o.position.set(x, seabed(x, z) - 0.3, z)
    o.rotation.y = random.range(0, 6.3)
    o.scale.set(random.range(0.7, 1.3), forest ? random.range(12, 23) : random.range(3, 8), 1)
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
    mesh.setColorAt(i, tone.set(random.pick(["#1f9a7a", "#2fbf7a", "#1a7f8a", "#7abf4a"])))
  }
  return { mesh, time }
}

/** Surface vue d'en dessous, et rayons de lumière qui en tombent. */
function water() {
  const group = new Group()
  const time = { value: 0 }
  const dome = new Mesh(
    new SphereGeometry(230, 40, 24),
    new ShaderMaterial({
      side: 1,
      depthWrite: false,
      uniforms: { time },
      vertexShader: /* glsl */ `
        varying vec3 dir;
        void main() { dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float time;
        varying vec3 dir;
        ${NOISE}
        void main() {
          vec3 d = normalize(dir);
          float h = d.y;
          vec3 c = mix(vec3(0.030, 0.105, 0.215), vec3(0.055, 0.30, 0.42), smoothstep(-0.05, 0.4, h));
          c = mix(c, vec3(0.20, 0.72, 0.72), smoothstep(0.35, 1.0, h));
          vec2 p = d.xz / max(h, 0.08) * 1.6;
          float a = noise(p * 1.4 + time * 0.12) - noise(p * 1.7 - time * 0.1 + 5.0);
          float web = smoothstep(0.86, 1.0, 1.0 - abs(a) * 2.2);
          c += vec3(0.35, 0.65, 0.6) * web * smoothstep(0.5, 0.95, h) * 0.7;
          // Silhouettes de récifs lointains, en deux plans
          vec2 w = normalize(d.xz);
          float far = 0.13 + fbm(w * 9.0 + 20.0) * 0.26;
          float near = 0.02 + fbm(w * 16.0 + 50.0) * 0.22;
          c = mix(c, vec3(0.035, 0.15, 0.29), smoothstep(far + 0.006, far - 0.006, h) * 0.8);
          c = mix(c, vec3(0.05, 0.08, 0.24), smoothstep(near + 0.006, near - 0.006, h) * 0.85);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  )
  dome.renderOrder = -1
  group.add(dome)
  const random = seeded(4)
  for (let i = 0; i < 16; i++) {
    const shaft = new Mesh(
      new PlaneGeometry(random.range(3, 9), 74).translate(0, -10, 0),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: 2,
        uniforms: { time, phase: { value: i * 1.7 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform float time, phase;
          varying vec2 vUv;
          void main() {
            float side = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
            float fall = smoothstep(0.05, 0.9, vUv.y);
            float beat = 0.55 + 0.45 * sin(time * 0.45 + phase + vUv.x * 5.0);
            gl_FragColor = vec4(vec3(0.25, 0.75, 0.7) * side * fall * beat * 0.17, 1.0);
          }`,
      }),
    )
    const a = random.range(0, 6.3)
    const d = random.range(12, 75)
    shaft.position.set(Math.cos(a) * d, 26, Math.sin(a) * d)
    shaft.rotation.set(0, random.range(-0.5, 0.5), 0.32)
    group.add(shaft)
  }
  return { group, time }
}

/** Fumée des cheminées : des volutes sombres, rougies à la sortie. */
function smoke() {
  const each = 26
  const mesh = new InstancedMesh(
    lump(1, 2, 0.4, 5),
    new MeshBasicMaterial({ transparent: true, opacity: 0.62, depthWrite: false }),
    CHIMNEYS.length * each,
  )
  mesh.frustumCulled = false
  const o = new Object3D()
  const tone = new Color()
  const ember = new Color("#ff7a3a").multiplyScalar(1.3)
  const ash = new Color("#4a3a86")
  const update = (time: number) => {
    CHIMNEYS.forEach((c, k) => {
      for (let i = 0; i < each; i++) {
        const t = (i / each + time * 0.045) % 1
        const turn = i * 2.4 + time * 0.25
        o.position.set(
          c.x + Math.cos(turn) * t * 2.4 + Math.sin(time * 0.3 + t * 4) * t * 3,
          c.h + t * 22,
          c.z + Math.sin(turn) * t * 2.4,
        )
        o.rotation.set(turn, i, 0)
        o.scale.setScalar(c.r * (0.14 + t * 0.55) * Math.min(1, (1 - t) * 4))
        o.updateMatrix()
        mesh.setMatrixAt(k * each + i, o.matrix)
        mesh.setColorAt(k * each + i, tone.copy(ember).lerp(ash, Math.min(1, t * 5)))
      }
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  return { mesh, update }
}

export function createScenery(fog: { color: string; density: number }) {
  const object = new Group()
  const solid = new Batch({ sway: true })
  const glow = new Batch({ sway: true })
  corals(solid, glow)
  wreck(solid, glow)
  ruins(solid, glow)
  chimneys(solid, glow)
  const floor = sand(fog)
  const algae = kelp()
  const sea = water()
  const matte = painted({ both: true })
  object.add(new Mesh(solid.geometry(), matte), new Mesh(glow.geometry(), glowing()))
  const plumes = smoke()
  object.add(floor, algae.mesh, sea.group, plumes.mesh)
  return {
    object,
    update(time: number) {
      floor.material.uniforms.time.value = time
      algae.time.value = time
      sea.time.value = time
      plumes.update(time)
    },
  }
}
