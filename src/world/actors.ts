import { type BufferGeometry, ConeGeometry, CylinderGeometry, SphereGeometry, Vector3 } from "three"
import { Batch, type Vec } from "./build"
import { fin, hull } from "./creatures"
import { AMBER, CREAM, CYAN, INK, PINK, SNOW } from "./palette"
import { branch, lump } from "./shapes"

/*
 * Figures articulées, à placer avec `Crowd`. Avant vers +z, sauf les poissons, qui nagent vers -z.
 * Le blanc pur prend la couleur donnée à chacun.
 */
const HALF = Math.PI

/** Passant : jambes et bras qui marchent, parapluie, chapeau de paille ou bonnet. */
export function person(wears: "umbrella" | "straw" | "lantern", pace = 6) {
  const b = new Batch({ joints: true })
  for (const s of [-1, 1]) {
    const phase = s > 0 ? 0 : HALF
    b.joint([s * 0.12, 0.72, 0], [0, 0.55, phase, pace])
    b.tube(0.085, 0.07, 0.62, "#4a2a58", [s * 0.12, 0.42, 0], undefined, 1, 7)
    b.box([0.16, 0.12, 0.3], INK, [s * 0.12, 0.08, 0.05])
    const holds = s > 0 && wears !== "straw"
    b.joint([s * 0.27, 1.32, 0], holds ? [0, 0.05, 0, pace] : [0, 0.5, phase + HALF, pace])
    if (holds) {
      b.tube(0.06, 0.07, 0.5, "#ffffff", [s * 0.31, 1.24, 0.2], [1.2, 0, 0], 1, 7)
      b.ball(0.07, "#ffcfa8", [s * 0.31, 1.33, 0.43])
    } else {
      b.tube(0.06, 0.07, 0.55, "#ffffff", [s * 0.31, 1.06, 0], [0, 0, s * 0.12], 1, 7)
      b.ball(0.07, "#ffcfa8", [s * 0.34, 0.77, 0])
    }
  }
  b.joint([0, 0.75, 0], [2, 0.05, 0, pace])
  b.tube(0.2, 0.36, 0.85, "#ffffff", [0, 1.02, 0], undefined, 1, 10)
  b.tube(0.27, 0.29, 0.09, "#c23a5a", [0, 0.98, 0], undefined, 1, 10)
  b.tube(0.2, 0.2, 0.13, "#ff5a5a", [0, 1.46, 0], undefined, 1, 9)
  b.ball(0.21, "#ffcfa8", [0, 1.68, 0])
  b.ball(0.225, "#3a1f3a", [0, 1.73, -0.05])
  for (const s of [-1, 1]) b.ball(0.028, INK, [s * 0.075, 1.68, 0.205])
  if (wears === "straw") {
    b.tube(0.4, 0.43, 0.04, "#f0b85a", [0, 1.84, 0], undefined, 1, 14)
    b.tube(0.17, 0.23, 0.2, "#ffd078", [0, 1.95, 0], undefined, 1, 12)
    b.tube(0.235, 0.24, 0.06, "#e0324e", [0, 1.88, 0], undefined, 1, 12)
    b.joint()
  } else if (wears === "umbrella") {
    b.joint([0.31, 1.33, 0.43], [2, 0.06, 1, pace / 2])
    b.tube(0.02, 0.02, 1.15, INK, [0.31, 1.85, 0.43], undefined, 1, 5)
    b.add(new ConeGeometry(0.88, 0.4, 10), "#ffffff", [0.24, 2.5, 0.3])
    b.add(new ConeGeometry(0.9, 0.1, 10, 1, true), CREAM, [0.24, 2.33, 0.3])
  } else {
    b.joint([0.31, 1.33, 0.43], [0, 0.22, 1, pace / 2])
    b.tube(0.018, 0.018, 0.34, INK, [0.31, 1.16, 0.43], undefined, 1, 4)
    b.ball(0.17, "#ffd070", [0.31, 0.9, 0.43], 2.2, 1.2)
  }
  return b.geometry()
}

type Beast = {
  coat: string
  belly: string
  dark: string
  /** Longueur, largeur et hauteur du corps, hauteur des pattes. */
  long: number
  wide: number
  legs: number
  pace: number
  stride: number
  /** Tête penchée vers l'herbe, en mètres sous le garrot. */
  graze?: number
  fluffy?: boolean
  horns?: "cow" | "deer"
  tail?: "wag" | "swat"
  patches?: string
}

/** Quadrupède : pattes en diagonale, tête qui broute ou qui regarde, queue vivante. */
export function beast(o: Beast) {
  const b = new Batch({ joints: true })
  const top = o.legs + o.wide * 0.55
  for (const s of [-1, 1])
    for (const e of [-1, 1]) {
      const at: Vec = [s * o.wide * 0.32, o.legs, e * o.long * 0.34]
      b.joint(at, [0, o.stride, s * e > 0 ? 0 : HALF, o.pace])
      b.tube(
        o.wide * 0.13,
        o.wide * 0.09,
        o.legs,
        o.dark,
        [at[0], o.legs / 2, at[2]],
        undefined,
        1,
        7,
      )
    }
  b.joint([0, top, 0], [0, 0.02, 0, o.pace * 2])
  const body = o.fluffy
    ? lump(o.wide * 0.62, 3, 0.16, 3).scale(1, 0.95, (o.long / o.wide) * 0.92)
    : lump(o.wide * 0.52, 3, 0.05, 3).scale(0.9, 0.95, (o.long / o.wide) * 1.05)
  b.tinted(body.translate(0, top, 0), (p) =>
    o.patches && Math.sin(p.x * 5 + 1) + Math.sin(p.z * 3.4) + Math.sin(p.y * 4) > 0.7
      ? o.patches
      : p.y < top - o.wide * 0.22
        ? o.belly
        : o.coat,
  )
  const neck: Vec = [0, top + o.wide * 0.15, o.long * 0.46]
  const down = o.graze ?? -o.wide * 0.35
  b.joint(neck, [0, o.graze ? 0.22 : 0.09, 0, o.graze ? 1.7 : o.pace / 2])
  const nose = new Vector3(0, neck[1] - down, neck[2] + o.wide * 0.55)
  b.shaded(
    branch(
      [new Vector3(neck[0], neck[1], neck[2] - 0.1), nose],
      o.wide * 0.24,
      o.wide * 0.17,
      8,
      3,
    ),
    o.fluffy ? o.dark : o.coat,
    o.fluffy ? o.dark : o.coat,
  )
  const skull = o.wide * 0.25
  b.tinted(lump(skull, 2, 0.05, 1).scale(0.85, 0.9, 1.35).translate(nose.x, nose.y, nose.z), (p) =>
    p.z > nose.z + skull * 0.7
      ? o.horns === "cow"
        ? "#ffb0b0"
        : o.dark
      : o.fluffy
        ? o.dark
        : o.coat,
  )
  for (const s of [-1, 1]) {
    b.ball(skull * 0.16, INK, [s * skull * 0.72, nose.y + skull * 0.25, nose.z + skull * 0.45])
    b.add(
      new SphereGeometry(skull * 0.42, 7, 5).scale(1.3, 0.35, 0.7),
      o.dark,
      [s * skull * 1.05, nose.y + skull * 0.45, nose.z - skull * 0.35],
      [0, 0, s * -0.4],
    )
    if (o.horns === "cow")
      b.add(new ConeGeometry(skull * 0.16, skull * 0.8, 6), CREAM, [
        s * skull * 0.55,
        nose.y + skull * 1.1,
        nose.z - skull * 0.3,
      ])
    if (o.horns === "deer")
      for (const [u, v, w] of [
        [0.7, 1.9, 0.2],
        [1.4, 2.7, -0.3],
        [0.5, 2.6, -0.8],
      ])
        b.shaded(
          branch(
            [
              new Vector3(s * skull * 0.4, nose.y + skull * 0.7, nose.z - skull * 0.2),
              new Vector3(
                s * skull * (0.4 + u * 0.5),
                nose.y + skull * v * 0.7,
                nose.z - skull * 0.3,
              ),
              new Vector3(s * skull * (0.4 + u), nose.y + skull * v, nose.z + skull * w),
            ],
            skull * 0.12,
            skull * 0.05,
            5,
            5,
          ),
          "#8a5a48",
          "#ffd8a0",
        )
  }
  const rump: Vec = [0, top + o.wide * 0.16, -o.long * 0.5]
  if (o.tail) {
    b.joint(rump, o.tail === "wag" ? [1, 0.75, 0, 13] : [2, 0.5, 0, 2.6])
    const end =
      o.tail === "wag"
        ? new Vector3(0, o.wide * 0.5, -o.wide * 0.55)
        : new Vector3(0, -o.wide * 0.8, -o.wide * 0.2)
    const from = new Vector3(...rump)
    b.shaded(
      branch([from, from.clone().add(end)], o.wide * 0.09, o.wide * 0.05, 6, 3),
      o.coat,
      o.coat,
    )
    b.ball(o.wide * 0.1, o.dark, from.add(end).toArray())
  } else b.ball(o.wide * 0.17, o.belly, rump)
  return b.geometry()
}

export const sheep = () =>
  beast({
    coat: "#fff2e2",
    belly: "#d0b0cc",
    dark: "#4a3050",
    long: 1.5,
    wide: 1.1,
    legs: 0.5,
    pace: 2.6,
    stride: 0.22,
    graze: 0.5,
    fluffy: true,
  })
export const cow = () =>
  beast({
    coat: "#fff0e0",
    belly: "#e8c8c0",
    dark: "#6a3a48",
    long: 2.5,
    wide: 1.4,
    legs: 0.85,
    pace: 1.6,
    stride: 0.12,
    graze: 0.75,
    horns: "cow",
    tail: "swat",
    patches: "#7a3a3a",
  })
export const dog = (coat = "#ffffff") =>
  beast({
    coat,
    belly: "#ffe8d0",
    dark: "#6a3a38",
    long: 0.95,
    wide: 0.44,
    legs: 0.42,
    pace: 11,
    stride: 0.7,
    tail: "wag",
  })
export const reindeer = () =>
  beast({
    coat: "#b8705a",
    belly: "#ffd8b8",
    dark: "#5a2c3e",
    long: 1.8,
    wide: 0.8,
    legs: 0.95,
    pace: 9,
    stride: 0.8,
    horns: "deer",
  })

/** Oiseau aux ailes coudées. `neck` : allongé comme une grue. */
export function bird(body: string, tip: string, neck: number, span = 1) {
  const b = new Batch({ joints: true })
  b.joint([0, 0, 0], [0, 0.06, 0, 8])
  b.tinted(lump(0.17, 2, 0.04, 1).scale(0.85, 0.8, 2.1), () => body)
  b.shaded(
    branch(
      [
        new Vector3(0, 0.02, 0.25),
        new Vector3(0, 0.1, 0.3 + neck * 0.5),
        new Vector3(0, 0.08, 0.4 + neck),
      ],
      0.08,
      0.045,
      6,
      6,
    ),
    body,
    body,
  )
  b.ball(0.085, body, [0, 0.09, 0.42 + neck])
  b.ball(0.06, "#e0324e", [0, 0.15, 0.41 + neck])
  b.add(new ConeGeometry(0.03, 0.24, 5).rotateX(HALF / 2), AMBER, [0, 0.07, 0.6 + neck])
  for (const s of [-1, 1])
    b.shaded(
      branch(
        [new Vector3(s * 0.05, -0.04, -0.3), new Vector3(s * 0.06, 0, -0.45 - neck)],
        0.025,
        0.015,
        4,
        2,
      ),
      tip,
      tip,
    )
  for (const s of [-1, 1]) {
    b.joint([s * 0.1, 0.06, 0], [2, 0.62, s > 0 ? 0 : HALF, 7])
    b.tinted(
      fin(
        (t) => [
          s * (0.1 + t * 1.05 * span),
          0.06 + Math.sin(t * 2.6) * 0.16,
          0.2 - t * t * 0.18,
          s * (0.1 + t * 1.15 * span),
          0.06 + Math.sin(t * 2.6) * 0.16,
          -0.26 - Math.sin(t * 3) * 0.12,
        ],
        8,
      ),
      (p) => (Math.abs(p.x) > 0.75 * span ? tip : body),
    )
  }
  return b.geometry()
}

export function butterfly() {
  const b = new Batch({ joints: true })
  b.tube(0.022, 0.016, 0.3, INK, [0, 0, 0], [HALF / 2, 0, 0], 1, 5)
  for (const s of [-1, 1]) {
    b.joint([0, 0, 0], [2, 1.05, s > 0 ? 0 : HALF, 15])
    for (const [w, z, r] of [
      [0.2, 0.09, 0.19],
      [0.15, -0.12, 0.14],
    ]) {
      b.add(new CylinderGeometry(r, r, 0.012, 9), "#ffffff", [s * w, 0.02, z])
      b.add(new CylinderGeometry(r * 0.4, r * 0.4, 0.02, 7), CREAM, [s * w * 1.1, 0.02, z])
    }
  }
  return b.geometry()
}

export function hen() {
  const b = new Batch({ joints: true })
  b.tinted(lump(0.26, 2, 0.08, 2).scale(0.85, 1, 1.25).translate(0, 0.42, 0), () => "#ffffff")
  b.add(new ConeGeometry(0.15, 0.4, 6).rotateX(-0.9), "#c24a3a", [0, 0.62, -0.32])
  b.joint([0, 0.42, 0.16], [0, 0.75, 0, 3.1])
  b.tube(0.08, 0.14, 0.34, "#ffffff", [0, 0.66, 0.22], [0.3, 0, 0], 1, 7)
  b.ball(0.1, "#ffffff", [0, 0.86, 0.28])
  b.ball(0.06, "#e0324e", [0, 0.97, 0.26])
  b.add(new ConeGeometry(0.04, 0.13, 5).rotateX(HALF / 2), AMBER, [0, 0.85, 0.42])
  for (const s of [-1, 1]) {
    b.joint([s * 0.08, 0.24, 0], [0, 0.45, s > 0 ? 0 : HALF, 5])
    b.tube(0.02, 0.02, 0.24, AMBER, [s * 0.08, 0.12, 0], undefined, 1, 4)
    b.box([0.1, 0.02, 0.14], AMBER, [s * 0.08, 0.01, 0.04])
  }
  return b.geometry()
}

/** Crabe : pattes qui pianotent, pinces qui s'ouvrent. */
export function crab() {
  const b = new Batch({ joints: true })
  b.tinted(lump(0.42, 3, 0.07, 3, 0.5).translate(0, 0.42, 0), (p) =>
    p.y > 0.42 ? "#ff6a4a" : "#ffb088",
  )
  for (const s of [-1, 1]) {
    b.tube(0.025, 0.03, 0.22, "#ff6a4a", [s * 0.13, 0.66, 0.24], undefined, 1, 5)
    b.ball(0.07, CREAM, [s * 0.13, 0.79, 0.24], 1.2)
    b.ball(0.035, INK, [s * 0.13, 0.8, 0.3])
    for (let k = 0; k < 4; k++) {
      const z = 0.22 - k * 0.17
      b.joint([s * 0.32, 0.4, z], [2, 0.3, k * 1.6 + (s > 0 ? 0 : HALF), 9])
      b.shaded(
        branch(
          [
            new Vector3(s * 0.32, 0.4, z),
            new Vector3(s * 0.62, 0.56, z),
            new Vector3(s * 0.82, 0.02, z),
          ],
          0.055,
          0.02,
          5,
          6,
        ),
        "#c23a3a",
        "#ff8a5a",
      )
    }
    b.joint([s * 0.32, 0.44, 0.24], [1, 0.3, s, 2])
    b.shaded(
      branch(
        [
          new Vector3(s * 0.32, 0.44, 0.24),
          new Vector3(s * 0.62, 0.56, 0.42),
          new Vector3(s * 0.52, 0.66, 0.68),
        ],
        0.07,
        0.07,
        6,
        6,
      ),
      "#d84a3a",
      "#ff8a5a",
    )
    b.ball(0.16, "#ff7a4a", [s * 0.5, 0.7, 0.76], 1, 0.8)
    b.add(new ConeGeometry(0.07, 0.3, 6).rotateX(1.3), "#ffb088", [s * 0.43, 0.76, 0.96])
    b.joint([s * 0.56, 0.7, 0.8], [1, 0.4, s, 5])
    b.add(new ConeGeometry(0.06, 0.28, 6).rotateX(1.5), "#ffb088", [s * 0.58, 0.7, 0.96])
  }
  return b.geometry()
}

/** Tortue de mer : quatre nageoires qui rament. */
export function turtle() {
  const b = new Batch({ joints: true })
  const shell = lump(1, 3, 0.03, 2, 0.46).scale(0.86, 1, 1.08)
  b.tinted(shell, (p) => {
    if (p.y < 0.02) return "#ffe6b0"
    const cell = Math.sin(p.x * 7.5) * Math.sin(p.z * 6.2)
    return Math.abs(cell) < 0.16 ? "#ffc86a" : cell > 0 ? "#1f8a7a" : "#2fae8a"
  })
  b.joint([0, 0, 0.9], [0, 0.12, 0, 1.6])
  b.shaded(
    branch([new Vector3(0, 0, 0.85), new Vector3(0, 0.12, 1.4)], 0.2, 0.2, 8, 3),
    "#5ac890",
    "#8ae0a0",
  )
  b.ball(0.27, "#7ad89a", [0, 0.16, 1.52], 1, 0.9)
  for (const s of [-1, 1]) {
    b.ball(0.055, INK, [s * 0.2, 0.24, 1.64])
    b.joint([s * 0.6, -0.04, 0.55], [2, 0.6, s > 0 ? 0 : HALF, 1.9])
    b.tinted(
      fin(
        (t) => [
          s * (0.6 + t * 1.5),
          -0.04,
          0.8 - t * 0.5,
          s * (0.6 + t * 1.35),
          -0.04,
          0.28 - t * 0.55,
        ],
        8,
      ),
      (p) => (Math.abs(p.x) > 1.5 ? "#ffe0a0" : "#5ac890"),
    )
    b.joint([s * 0.5, -0.04, -0.75], [1, 0.4, s, 1.9])
    b.tinted(
      fin(
        (t) => [
          s * (0.42 + t * 0.6),
          -0.04,
          -0.65 - t * 0.35,
          s * (0.3 + t * 0.4),
          -0.04,
          -0.85 - t * 0.5,
        ],
        5,
      ),
      () => "#5ac890",
    )
  }
  return b.geometry()
}

export function seahorse() {
  const b = new Batch({ joints: true })
  const spine = [
    [0, 1.5, 0.1],
    [0, 1.25, -0.12],
    [0, 0.8, 0],
    [0, 0.35, -0.05],
    [0, 0.02, 0.12],
    [0, 0.05, 0.34],
    [0, 0.22, 0.28],
  ].map(([x, y, z]) => new Vector3(x, y, z))
  b.shaded(branch(spine, 0.2, 0.05, 9, 22), "#ffffff", "#ffffff")
  b.ball(0.24, "#ffffff", [0, 0.92, 0.04], 1, 1.4)
  b.ball(0.2, "#ffffff", [0, 1.56, 0.14])
  b.tube(0.05, 0.08, 0.34, "#ffffff", [0, 1.52, 0.4], [HALF / 2, 0, 0], 1, 8)
  for (let k = 0; k < 6; k++)
    b.add(new ConeGeometry(0.05, 0.2, 5).rotateX(-0.9), AMBER, [
      0,
      1.72 - k * 0.2,
      -0.12 - Math.sin(k * 0.6) * 0.08,
    ])
  for (const s of [-1, 1]) b.ball(0.05, INK, [s * 0.17, 1.6, 0.22])
  b.joint([0, 0.95, -0.2], [1, 0.6, 0, 16])
  b.tinted(
    fin((t) => [0, 1.15 - t * 0.5, -0.18, 0, 1.2 - t * 0.6, -0.24 - Math.sin(t * HALF) * 0.3], 6),
    () => CREAM,
  )
  return b.geometry()
}

/** Poisson de récif, tête vers -z. `tall` : hauteur du corps ; `stripes` : couleur des bandes. */
export function reefFish(tall: number, stripes: string, long = 0.8): BufferGeometry {
  const b = new Batch()
  b.tinted(
    hull(
      (t) => {
        const bulk =
          t < 0.35
            ? Math.sin((t / 0.35) * HALF * 0.5) ** 0.7
            : Math.cos(((t - 0.35) / 0.65) * HALF * 0.5) ** 0.8
        return { x: -long / 2 + t * long, y: 0, w: 0.01 + bulk * 0.1, h: 0.015 + bulk * tall }
      },
      10,
      8,
    ).rotateY(-HALF / 2),
    (p) => (Math.sin((p.z / long) * 15 + 1.2) > 0.45 ? stripes : "#ffffff"),
  )
  for (const v of [-1, 1])
    b.tinted(
      fin(
        (t) => [
          0,
          v * t * tall * 1.15,
          long * (0.44 + t * 0.32),
          0,
          v * t * 0.04,
          long * (0.46 + t * 0.14),
        ],
        3,
      ),
      () => stripes,
    )
  b.tinted(
    fin(
      (t) => [
        0,
        tall * (0.9 - t * 0.5),
        long * (-0.18 + t * 0.4),
        0,
        tall * (1 + Math.sin(t * HALF) * 0.75),
        long * (-0.1 + t * 0.52),
      ],
      4,
    ),
    () => stripes,
  )
  for (const s of [-1, 1]) b.ball(0.035, INK, [s * 0.075, tall * 0.2, -long * 0.32])
  return b.geometry()
}

/** Drone livreur : quatre rotors, un cadeau, des feux. Renvoie corps et lumières. */
export function drone() {
  const b = new Batch({ joints: true })
  const glow = new Batch({ joints: true })
  b.tinted(lump(0.4, 3, 0.03, 1, 0.55), (p) => (p.y > 0 ? "#f4e8ff" : "#6a4a98"))
  b.box([0.62, 0.56, 0.62], "#ffffff", [0, -0.72, 0])
  b.box([0.64, 0.58, 0.14], CREAM, [0, -0.72, 0])
  b.box([0.14, 0.58, 0.64], CREAM, [0, -0.72, 0])
  for (const s of [-1, 1]) b.ball(0.12, CREAM, [s * 0.12, -0.4, 0], 1, 0.6)
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const at: Vec = [x * 0.72, 0.2, z * 0.72]
      b.joint()
      b.shaded(
        branch([new Vector3(0, 0.05, 0), new Vector3(at[0], 0.1, at[2])], 0.07, 0.05, 6, 2),
        INK,
        "#8a6ab8",
      )
      b.tube(0.07, 0.09, 0.2, INK, [at[0], 0.12, at[2]], undefined, 1, 8)
      b.joint(at, [1, 0, x + z, x * z * 26])
      b.box([0.95, 0.02, 0.09], CYAN, [at[0], 0.25, at[2]])
      b.box([0.09, 0.02, 0.95], CYAN, [at[0], 0.25, at[2]])
      glow.ball(0.07, z > 0 ? "#3dffa0" : PINK, [at[0], 0, at[2]], 2.6)
    }
  glow.ball(0.12, CYAN, [0, 0.05, 0.36], 2.4)
  return { body: b.geometry(), glow: glow.geometry() }
}

/** Traîneau du ciel, patins et cadeaux ; ses rennes sont une troupe à part. */
export function sleigh() {
  const b = new Batch()
  b.shaded(lump(1, 3, 0.04, 2, 0.6).scale(1.05, 1, 1.7).translate(0, 0.95, 0), "#8a1a3a", "#f0485a")
  b.box([1.9, 0.12, 3.1], AMBER, [0, 1.3, 0])
  for (const s of [-1, 1]) {
    b.shaded(
      branch(
        [
          new Vector3(s * 0.8, 0.1, -1.8),
          new Vector3(s * 0.8, 0.05, 1.4),
          new Vector3(s * 0.8, 0.5, 2.3),
          new Vector3(s * 0.8, 1.1, 2),
        ],
        0.08,
        0.06,
        6,
        18,
      ),
      AMBER,
      "#fff0b8",
    )
    for (const z of [-1, 0.8]) b.tube(0.05, 0.05, 0.6, AMBER, [s * 0.8, 0.38, z], undefined, 1, 5)
  }
  for (const [i, c] of [CYAN, PINK, AMBER, "#8a5aff", "#3dba7a"].entries()) {
    const at: Vec = [((i % 3) - 1) * 0.55, 1.7 + (i > 2 ? 0.55 : 0), -0.75 + (i % 2) * 0.35]
    b.box([0.6, 0.6, 0.6], c, at, [0, i, 0])
    b.box([0.62, 0.62, 0.13], CREAM, at, [0, i, 0])
  }
  b.ball(0.5, "#e0324e", [0, 1.75, 0.65], 1, 1.15)
  b.ball(0.3, "#ffcfa8", [0, 2.45, 0.7])
  b.ball(0.27, SNOW, [0, 2.3, 0.82])
  b.add(new ConeGeometry(0.3, 0.65, 10).rotateX(-0.4), "#e0324e", [0, 2.85, 0.6])
  b.ball(0.11, SNOW, [0, 3.12, 0.44])
  return b.geometry()
}
