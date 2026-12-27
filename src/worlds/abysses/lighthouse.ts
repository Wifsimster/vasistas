import {
  AdditiveBlending,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  type Texture,
  TorusGeometry,
  Vector3,
} from "three"
import { Batch } from "../../world/build"
import { painted } from "../../world/paint"
import { AMBER, CREAM, CYAN, INK, PINK } from "../../world/palette"
import { seeded } from "../../world/random"
import { branch, lathe, lump } from "../../world/shapes"
import { LIGHTHOUSE } from "./plan"

const RINGS = 12

/** Le phare englouti. Chaque perle rallume un anneau ; la douzième, la lampe. */
export class Lighthouse {
  readonly object = new Group()
  private rings: MeshBasicMaterial[] = []
  private lamp = new MeshBasicMaterial()
  private halo: Sprite
  private beams = new Group()
  private beam: ShaderMaterial
  private shown = 0

  constructor(halo: Texture) {
    const { radius: R, height: H } = LIGHTHOUSE
    const at = (q: number) => R * (1 - q * 0.42)
    const solid = new Batch()
    const random = seeded(6)
    // Socle de roche
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2
      const d = random.range(4.4, 6.4)
      const s = random.range(1.4, 2.7)
      solid.shaded(
        lump(s, 2, 0.3, i, 0.8).translate(
          Math.cos(a) * d,
          random.range(-0.2, 0.9),
          Math.sin(a) * d,
        ),
        "#2a2058",
        "#7a6ab8",
      )
    }
    // Fût rayé
    for (let i = 0; i < 9; i++) {
      const q0 = i / 9
      const q1 = (i + 1) / 9
      const drum = new CylinderGeometry(at(q1), at(q0), H / 9, 26).translate(
        0,
        (H * (q0 + q1)) / 2 + 1,
        0,
      )
      if (i % 2) solid.shaded(drum, "#d0305a", "#ff5a6a")
      else solid.shaded(drum, "#c4b6e8", "#fff4ff")
    }
    // Fenêtres, porte
    for (let i = 0; i < 8; i++) {
      const a = i * 1.35 + 0.4
      const q = (i + 0.6) / 8.4
      const r = at(q)
      solid.box([0.95, 1.5, 0.35], INK, [Math.sin(a) * r, q * H + 1, Math.cos(a) * r], [0, a, 0])
    }
    solid.box([2, 3.2, 0.6], "#5a2a4a", [0, 3, R * 0.96])
    solid.add(new TorusGeometry(1.05, 0.22, 6, 14, Math.PI), "#e8dcf4", [0, 4.5, R * 1.02])
    // Galerie, lanterne, dôme
    solid.shaded(
      lathe(
        [
          [at(1), H],
          [at(1) + 1.1, H + 0.9],
          [at(1) + 1.1, H + 1.2],
          [0, H + 1.2],
        ],
        26,
      ).translate(0, 0.6, 0),
      "#5a3a86",
      "#8a6ab8",
    )
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2
      const r = at(1) + 1
      solid.box([0.08, 1, 0.08], INK, [Math.cos(a) * r, H + 2.2, Math.sin(a) * r])
    }
    solid.add(new TorusGeometry(at(1) + 1, 0.07, 5, 30).rotateX(Math.PI / 2), "#e0486a", [
      0,
      H + 2.7,
      0,
    ])
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      solid.box([0.12, 2.8, 0.12], INK, [Math.cos(a) * 1.5, H + 3.1, Math.sin(a) * 1.5])
    }
    solid.shaded(
      lathe(
        [
          [1.95, H + 4.4],
          [1.85, H + 4.7],
          [1.3, H + 5.6],
          [0.5, H + 6.2],
          [0.12, H + 6.6],
          [0, H + 7.4],
        ],
        22,
      ),
      "#a02a5a",
      "#ff7a8a",
    )
    // Coraux et lierre marin qui grimpent
    for (let i = 0; i < 5; i++) {
      const turn = random.range(0, 6)
      const points = Array.from({ length: 9 }, (_, k) => {
        const q = (k / 8) * random.range(0.5, 0.62)
        const a = turn + k * 0.42
        return new Vector3(Math.cos(a) * (at(q) + 0.12), q * H + 1, Math.sin(a) * (at(q) + 0.12))
      })
      const tone = random.pick([
        ["#0f6a7a", "#4fe6d0"],
        ["#8a2f2f", "#ff9a4a"],
        ["#7a1f5c", "#ff5f8f"],
      ] as const)
      solid.shaded(branch(points, 0.3, 0.07, 6, 26), tone[0], tone[1])
      for (const p of points.slice(1))
        solid.shaded(
          lump(random.range(0.25, 0.55), 1, 0.3, i).translate(p.x * 1.04, p.y, p.z * 1.04),
          tone[0],
          tone[1],
        )
    }
    this.object.add(new Mesh(solid.geometry(), painted({ both: true })))

    for (let i = 0; i < RINGS; i++) {
      const q = (i + 0.6) / RINGS
      const material = new MeshBasicMaterial()
      const ring = new Mesh(
        new TorusGeometry(at(q) + 0.16, 0.11, 6, 44).rotateX(Math.PI / 2),
        material,
      )
      ring.position.y = q * H + 1
      this.rings.push(material)
      this.object.add(ring)
    }
    const lamp = new Mesh(
      lathe(
        [
          [0, -1.1],
          [0.75, -0.75],
          [1.05, 0],
          [0.75, 0.75],
          [0, 1.1],
        ],
        16,
      ),
      this.lamp,
    )
    lamp.position.y = H + 3
    this.halo = new Sprite(
      new SpriteMaterial({
        map: halo,
        color: AMBER,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.halo.position.y = H + 3
    this.beam = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: { power: { value: 0 }, tint: { value: new Color(CREAM) } },
      vertexShader: /* glsl */ `
        varying vec3 n, view;
        varying float far;
        void main() {
          far = -position.y / 70.0;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          n = normalMatrix * normal;
          view = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float power;
        uniform vec3 tint;
        varying vec3 n, view;
        varying float far;
        void main() {
          float core = pow(abs(dot(normalize(n), normalize(view))), 1.5);
          gl_FragColor = vec4(tint * core * pow(1.0 - far, 2.0) * power * 0.5, 1.0);
        }`,
    })
    for (const s of [-1, 1]) {
      const cone = new Mesh(new ConeGeometry(9, 70, 30, 1, true).translate(0, -35, 0), this.beam)
      cone.rotation.z = (s * Math.PI) / 2
      this.beams.add(cone)
    }
    this.beams.position.y = H + 3
    this.object.add(lamp, this.halo, this.beams)
  }

  update(time: number, dt: number, found: number) {
    this.shown += Math.sign(found - this.shown) * Math.min(Math.abs(found - this.shown), dt * 0.9)
    this.rings.forEach((material, i) => {
      const lit = Math.min(Math.max(this.shown - i, 0), 1)
      const pulse = 0.85 + Math.sin(time * 2 - i * 0.6) * 0.25
      material.color.set([CYAN, AMBER, PINK][i % 3]).multiplyScalar(0.16 + lit * 2 * pulse)
    })
    const full = Math.max(0, this.shown - RINGS + 1)
    this.lamp.color.set(AMBER).multiplyScalar(0.55 + full * 3)
    this.halo.scale.setScalar(4 + full * 22)
    this.beam.uniforms.power.value = full
    this.beams.rotation.y = time * 0.5
    this.beams.visible = full > 0
  }
}
