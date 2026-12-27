import {
  BackSide,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three"
import { NOISE } from "../../world/glsl"
import { painted } from "../../world/paint"
import { seeded } from "../../world/random"
import { lump } from "../../world/shapes"
import { blades, type Tuft } from "./blades"
import { deckAt } from "./buildings"
import {
  BRIDGE,
  FARM,
  FIELDS,
  fromPath,
  fromRiver,
  height,
  MILL,
  PATH,
  river,
  WATER,
  wheatAt,
} from "./plan"
import { FOG } from "./tones"

const SIZE = 150

function terrain() {
  const cells = 210
  const g = new PlaneGeometry(2, 2, cells, cells).rotateX(-Math.PI / 2)
  const at = g.attributes.position
  const colors = new Float32Array(at.count * 3)
  const tone = new Color()
  const meadow = new Color("#2f7a5c")
  const bright = new Color("#8fb04e")
  const soil = new Color("#9a5434")
  const mud = new Color("#3a3558")
  const far = new Color("#5a5a7c")
  // Mailles serrées au centre, larges au loin
  const spread = (u: number) => SIZE * (0.42 * u + 0.58 * u ** 3)
  for (let i = 0; i < at.count; i++) {
    const x = spread(at.getX(i))
    const z = spread(at.getZ(i))
    const y = height(x, z)
    at.setXYZ(i, x, y, z)
    const patch = Math.sin(x * 0.13 + Math.sin(z * 0.09) * 2) * Math.cos(z * 0.11 + 1) * 0.5 + 0.5
    tone.lerpColors(meadow, bright, patch * 0.75 + Math.min(Math.max(y - 3, 0) * 0.05, 0.25))
    if (wheatAt(x, z)) tone.copy(soil)
    const edge = fromRiver(x, z) - WATER
    if (edge < 2) tone.lerp(mud, Math.min(Math.max((2 - edge) / 2.2, 0), 1))
    tone.lerp(far, Math.min(Math.max((Math.hypot(x, z) - 80) / 70, 0), 0.7))
    tone.toArray(colors, i * 3)
  }
  g.setAttribute("color", new Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return new Mesh(g, painted({ grain: 1.6 }))
}

/** Bande posée le long d'une courbe : l'eau, le chemin. */
function ribbon(points: Vector3[], half: number, across: number, y?: (p: Vector3) => number) {
  const position: number[] = []
  const uv: number[] = []
  const index: number[] = []
  let along = 0
  points.forEach((p, i) => {
    const next = points[Math.min(i + 1, points.length - 1)]
    const before = points[Math.max(i - 1, 0)]
    const side = new Vector3(next.z - before.z, 0, before.x - next.x).normalize()
    if (i) along += p.distanceTo(before)
    for (let k = 0; k <= across; k++) {
      const u = (k / across) * 2 - 1
      const q = p.clone().addScaledVector(side, u * half)
      position.push(q.x, y ? y(q) : q.y, q.z)
      uv.push(u, along)
      if (i && k) {
        const a = i * (across + 1) + k
        index.push(a, a - across - 2, a - 1, a, a - across - 1, a - across - 2)
      }
    }
  })
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(position, 3))
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** Le cours d'eau : reflets, courant peint, écume au bord. */
export function createWater() {
  const points = Array.from({ length: 200 }, (_, i) => {
    const z = 145 - i * 1.45
    return new Vector3(river(z), 0, z)
  })
  const material = new ShaderMaterial({
    uniforms: {
      mirror: { value: null },
      matrix: { value: null },
      time: { value: 0 },
      lit: { value: 0 },
      haze: { value: new Color(FOG.color) },
      density: { value: FOG.density },
    },
    vertexShader: /* glsl */ `
      uniform mat4 matrix;
      varying vec4 place;
      varying vec2 flow, at;
      varying float away;
      void main() {
        flow = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        at = world.xz;
        place = matrix * world;
        vec4 mv = viewMatrix * world;
        away = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D mirror;
      uniform float time, density, lit;
      uniform vec3 haze;
      varying vec4 place;
      varying vec2 flow, at;
      varying float away;
      ${NOISE}
      void main() {
        float edge = abs(flow.x) * 7.0;
        // Le courant va vers le premier plan, plus vite au milieu.
        float speed = time * (1.7 - abs(flow.x) * 0.6);
        vec2 p = vec2(flow.x * 7.0, flow.y + speed);
        float ripple = noise(p * vec2(1.5, 0.55)) + noise(p * vec2(3.4, 1.2) + 9.0) * 0.5 - 0.75;
        vec2 uv = place.xy / place.w + vec2(ripple * 0.012, ripple * 0.03);
        vec3 r = vec3(0.0);
        for (int i = 0; i < 4; i++)
          r += texture2D(mirror, uv + vec2(0.0, (float(i) - 1.5) * 0.007)).rgb;
        r *= 0.25;
        vec3 c = mix(vec3(0.03, 0.20, 0.27), vec3(0.05, 0.34, 0.36), noise(p * vec2(0.4, 0.12)));
        c = c * 0.6 + r * 0.74;
        // Filets clairs étirés par le courant
        float streak = smoothstep(0.70, 0.76, noise(p * vec2(2.4, 0.22) + 3.0));
        c += vec3(0.65, 0.80, 0.75) * streak * 0.24;
        float foam = smoothstep(4.0, 5.0, edge + noise(vec2(flow.x * 3.0, p.y * 0.9)) * 1.3 - 0.4);
        foam *= smoothstep(0.42, 0.5, noise(vec2(edge * 2.2, p.y * 0.8)));
        c = mix(c, vec3(0.95, 0.88, 0.86), foam * 0.6);
        float fog = 1.0 - exp(-density * density * away * away);
        gl_FragColor = vec4(mix(c, haze, fog), 1.0);
      }`,
  })
  return new Mesh(ribbon(points, 7, 8), material)
}

/** Couchant d'été : horizon doré, haut du ciel bleu canard, lune des moissons. */
function dome(time: { value: number }) {
  const mesh = new Mesh(
    new SphereGeometry(235, 48, 32),
    new ShaderMaterial({
      side: BackSide,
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
          vec3 c = mix(vec3(0.92, 0.46, 0.20), vec3(0.70, 0.22, 0.32), smoothstep(0.0, 0.17, h));
          c = mix(c, vec3(0.17, 0.14, 0.38), smoothstep(0.12, 0.36, h));
          c = mix(c, vec3(0.03, 0.16, 0.30), smoothstep(0.30, 0.62, h));
          c = mix(c, vec3(0.01, 0.05, 0.16), smoothstep(0.6, 1.0, h));
          // Lune des moissons, énorme, derrière le moulin
          vec3 moon = normalize(vec3(-0.02, 0.255, -1.0));
          float near = dot(d, moon);
          vec2 q = vec2(d.x - moon.x, h - moon.y) / 0.125;
          c += vec3(1.0, 0.62, 0.30) * pow(max(near, 0.0), 30.0) * 0.16;
          float disc = smoothstep(0.9922, 0.9926, near);
          float sea = smoothstep(0.50, 0.54, fbm(q * 1.7 + 4.0));
          c = mix(c, mix(vec3(0.98, 0.74, 0.42), vec3(0.80, 0.46, 0.30), sea), disc);
          // Longs nuages d'altitude, brossés dans le sens du vent
          vec2 s = d.xz / (h + 0.22);
          s = mat2(0.94, 0.34, -0.34, 0.94) * s;
          float veil = fbm(s * vec2(0.8, 3.6) + vec2(time * 0.008, 0.0));
          float high = smoothstep(0.53, 0.56, veil) * smoothstep(0.05, 0.16, h) * smoothstep(0.75, 0.35, h);
          vec3 cloud = mix(vec3(0.88, 0.38, 0.30), vec3(0.42, 0.20, 0.44), smoothstep(0.1, 0.45, h));
          cloud = mix(cloud, vec3(0.92, 0.56, 0.40), smoothstep(0.62, 0.64, veil));
          c = mix(c, cloud, high * mix(0.8, 0.3, disc));
          vec2 cell = floor(d.xz / (h + 0.3) * 60.0);
          c += step(0.988, hash(cell)) * smoothstep(0.38, 0.7, h) * (1.0 - high) * 0.9;
          // Crêtes lointaines
          vec2 turn = normalize(d.xz);
          for (int i = 0; i < 2; i++) {
            float k = float(i);
            float ridge = 0.085 - k * 0.035 + (fbm(turn * (3.0 + k * 3.0) + k * 7.0) - 0.5) * 0.11;
            c = mix(c, mix(vec3(0.62, 0.27, 0.38), vec3(0.40, 0.20, 0.38), k), smoothstep(0.002, -0.002, h - ridge) * 0.9);
          }
          // Sous l'horizon : la terre en coupe, quand la vitre tranche une butte
          float layer = noise(vec2(turn.x * 9.0, h * 26.0)) + noise(vec2(turn.x * 24.0, h * 70.0)) * 0.5;
          vec3 soil = mix(vec3(0.10, 0.045, 0.09), vec3(0.19, 0.08, 0.10), smoothstep(0.7, 0.78, layer));
          c = mix(c, soil, smoothstep(-0.03, -0.05, h));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  )
  mesh.renderOrder = -1
  return mesh
}

/** Touffes de blé en rangs, champ par champ. */
function wheat() {
  const random = seeded(31)
  return FIELDS.map((f) => {
    const tufts: Tuft[] = []
    const cos = Math.cos(f.turn)
    const sin = Math.sin(f.turn)
    for (let u = -f.w / 2; u < f.w / 2; u += 0.72)
      for (let v = -f.d / 2; v < f.d / 2; v += 0.6) {
        const a = u + random.range(-0.13, 0.13)
        const b = v + random.range(-0.2, 0.2)
        const x = f.x + a * cos + b * sin
        const z = f.z - a * sin + b * cos
        if (!wheatAt(x, z)) continue
        tufts.push({
          x,
          y: height(x, z) - 0.05,
          z,
          size: random.range(1.2, 1.55),
          turn: random.range(0, 6.3),
        })
      }
    return blades(tufts, {
      low: "#6a2c38",
      mid: "#c8742c",
      high: "#ffcf62",
      stalks: 6,
      spread: 0.36,
      ear: 0.3,
      width: 0.018,
      wake: 1,
    })
  })
}

function scatter(count: number, seed: number, keep: (x: number, z: number) => boolean, reach = 78) {
  const random = seeded(seed)
  const list: Tuft[] = []
  for (let n = 0; list.length < count && n < count * 20; n++) {
    const a = random.range(0, 6.3)
    const d = reach * Math.sqrt(random.next())
    const x = Math.cos(a) * d
    const z = Math.sin(a) * d
    if (keep(x, z))
      list.push({
        x,
        y: height(x, z) - 0.04,
        z,
        size: random.range(0.75, 1.25),
        turn: random.range(0, 6.3),
      })
  }
  return list
}

/** Coquelicots, bleuets et marguerites, par taches. */
function flowers() {
  const kinds = ["#ff3f4a", "#ff5a4a", "#7fa0ff", "#fff0d8", "#ff7ac0"]
  const spots = scatter(2600, 5, (x, z) => {
    const clump = Math.sin(x * 0.42 + 2) * Math.sin(z * 0.37) + Math.sin(x * 0.11 - z * 0.14)
    return clump > 0.55 && !wheatAt(x, z) && fromRiver(x, z) > WATER + 1.6 && fromPath(x, z) > 1.9
  })
  const mesh = new InstancedMesh(
    lump(0.13, 1, 0.2, 3, 0.6),
    new MeshBasicMaterial({ color: "#d8c8d8" }),
    spots.length,
  )
  const o = new Object3D()
  const tone = new Color()
  spots.forEach((s, i) => {
    o.position.set(s.x, s.y + 0.55 * s.size, s.z)
    o.scale.setScalar(s.size)
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
    mesh.setColorAt(i, tone.set(kinds[Math.floor(Math.abs(Math.sin(s.x * 0.2) * 5)) % 5]))
  })
  mesh.computeBoundingSphere()
  return mesh
}

export function createLand() {
  const object = new Group()
  const time = { value: 0 }
  const curve = new CatmullRomCurve3(PATH.map(([x, z]) => new Vector3(x, 0, z)))
  const lane = ribbon(curve.getPoints(130), 1.35, 6, (p) =>
    Math.abs(p.z - BRIDGE.z) < 3 && Math.abs(p.x - BRIDGE.x) < BRIDGE.half
      ? deckAt(p.x) + 0.05
      : height(p.x, p.z) + 0.09,
  )
  const plain = scatter(
    15000,
    77,
    (x, z) =>
      !wheatAt(x, z) &&
      fromRiver(x, z) > WATER + 0.7 &&
      fromPath(x, z) > 1.5 &&
      Math.hypot(x - MILL.x, z - MILL.z) > 5 &&
      Math.hypot(x - FARM.x, z - FARM.z) > 9,
  )
  const banks = scatter(
    1500,
    78,
    (x, z) =>
      Math.abs(fromRiver(x, z) - WATER) < 0.75 &&
      Math.sin(z * 0.4) + Math.sin(z * 0.17 + 1) > 0.1 &&
      Math.abs(z - BRIDGE.z) > 4,
  )
  const heavy = new Group()
  heavy.add(
    ...wheat(),
    blades(plain, {
      low: "#1f5a4c",
      mid: "#4f9450",
      high: "#c8d868",
      stalks: 7,
      spread: 0.34,
      ear: 0,
      width: 0.045,
      wake: 0.35,
    }),
    flowers(),
  )
  const reeds = blades(
    banks.map((t) => ({ ...t, size: t.size * 1.9 })),
    {
      low: "#1f4f56",
      mid: "#4a9a60",
      high: "#e09a50",
      stalks: 7,
      spread: 0.16,
      ear: 0.2,
      width: 0.022,
      wake: 0.35,
    },
  )
  const ground = terrain()
  const under = new Mesh(
    ground.geometry,
    new MeshBasicMaterial({ color: "#5a2a44", side: BackSide }),
  )
  object.add(
    dome(time),
    ground,
    under,
    new Mesh(lane, painted({ vertexColors: false, color: "#d08a5c", both: true })),
    reeds,
    heavy,
  )
  return {
    object,
    /** Absents du reflet : trop fins et trop lourds, ou placés entre l'eau et lui. */
    unseen: [heavy, under],
    update(now: number) {
      time.value = now
    },
  }
}
