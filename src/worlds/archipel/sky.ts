import {
  BackSide,
  CircleGeometry,
  Color,
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  ShaderMaterial,
  SphereGeometry,
} from "three"
import { NOISE } from "../../world/glsl"
import { painted } from "../../world/paint"
import { seeded } from "../../world/random"
import { lump } from "../../world/shapes"
import { CLOUDS } from "./plan"

/** Couchant peint : grand soleil, bancs de nuages, premières étoiles. */
function dome(time: { value: number }) {
  const mesh = new Mesh(
    new SphereGeometry(230, 48, 32),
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
          vec3 sun = normalize(vec3(-0.32, 0.15, -1.0));
          vec3 c = mix(vec3(0.98, 0.36, 0.16), vec3(0.80, 0.16, 0.30), smoothstep(-0.03, 0.17, h));
          c = mix(c, vec3(0.30, 0.09, 0.40), smoothstep(0.12, 0.42, h));
          c = mix(c, vec3(0.05, 0.06, 0.26), smoothstep(0.35, 0.9, h));
          float near = dot(d, sun);
          c += vec3(1.0, 0.42, 0.12) * pow(max(near, 0.0), 14.0) * 0.32;
          // Disque barré de bandes, comme sur une estampe
          float disc = smoothstep(0.9832, 0.9836, near);
          float bands = step(0.28, fract((h - 0.15) * 42.0)) + step(0.15, h);
          c = mix(c, vec3(1.25, 0.74, 0.30), disc * min(bands, 1.0));
          vec2 turn = normalize(d.xz);
          for (int i = 0; i < 4; i++) {
            float k = float(i);
            float level = 0.05 + k * 0.085;
            float shape = fbm(turn * (4.0 + k * 1.6) + vec2(h * 5.0 + time * 0.006 * (k + 1.0), h * 9.0) + k * 9.0 + 20.0);
            float body = smoothstep(0.52, 0.535, shape) * smoothstep(0.075, 0.03, abs(h - level));
            float light = smoothstep(0.585, 0.6, shape);
            vec3 tone = mix(vec3(0.52, 0.12, 0.34), vec3(1.0, 0.50, 0.38), light);
            c = mix(c, mix(tone, vec3(0.32, 0.14, 0.46), k * 0.22), body * 0.85);
          }
          vec2 cell = floor(d.xz / (h + 0.3) * 60.0);
          c += step(0.99, hash(cell)) * smoothstep(0.42, 0.75, h) * 0.8;
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  )
  mesh.renderOrder = -1
  return mesh
}

/** Mer de nuages : une nappe peinte, d'où sortent des bourgeons à facettes douces. */
export function createSky() {
  const object = new Group()
  const time = { value: 0 }
  const sheet = new Mesh(
    new CircleGeometry(226, 72).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms: { time, haze: { value: new Color("#fc9c6c") } },
      vertexShader: /* glsl */ `
        varying vec2 at;
        varying float away;
        void main() {
          at = position.xz;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          away = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float time;
        uniform vec3 haze;
        varying vec2 at;
        varying float away;
        ${NOISE}
        void main() {
          vec2 p = at * 0.035 + time * 0.012;
          float n = fbm(p + fbm(p * 1.7) * 0.8);
          vec3 c = mix(vec3(0.17, 0.06, 0.33), vec3(0.42, 0.12, 0.42), smoothstep(0.38, 0.41, n));
          c = mix(c, vec3(0.74, 0.24, 0.40), smoothstep(0.50, 0.53, n));
          c = mix(c, vec3(1.0, 0.52, 0.36), smoothstep(0.62, 0.64, n));
          gl_FragColor = vec4(mix(c, haze, smoothstep(60.0, 190.0, away)), 1.0);
        }`,
    }),
  )
  sheet.position.y = CLOUDS - 1

  const random = seeded(13)
  const count = 520
  const puffs = new InstancedMesh(
    lump(1, 3, 0.2, 2, 0.75),
    painted({ vertexColors: false, grain: 0.7 }),
    count,
  )
  puffs.frustumCulled = false
  const o = new Object3D()
  const tone = new Color()
  for (let i = 0; i < count; i += 8) {
    // Par grappes : un gros bourgeon et ses voisins
    const a = random.range(0, 6.3)
    const d = 12 + random.next() ** 0.7 * 165
    const size = random.range(3, 8) * (0.7 + d / 130)
    const x = Math.cos(a) * d
    const z = Math.sin(a) * d
    const base = random.pick(["#c86a9a", "#b85a96", "#d8788e", "#a452a0"])
    for (let k = 0; k < 8; k++) {
      const s = size * (k ? random.range(0.35, 0.75) : 1)
      o.position.set(
        x + (k ? random.range(-1.5, 1.5) * size : 0),
        CLOUDS - 1.2 + s * 0.12,
        z + (k ? random.range(-0.7, 0.7) * size : 0),
      )
      o.rotation.y = random.range(0, 6)
      o.scale.set(s * 1.25, s, s)
      o.updateMatrix()
      puffs.setMatrixAt(i + k, o.matrix)
      puffs.setColorAt(i + k, tone.set(base))
    }
  }
  object.add(dome(time), sheet, puffs)
  return {
    object,
    update(now: number) {
      time.value = now
      puffs.rotation.y = now * 0.0016
    },
  }
}
