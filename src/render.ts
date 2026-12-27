import {
  DepthTexture,
  HalfFloatType,
  type PerspectiveCamera,
  type Scene,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three"
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js"
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js"

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

/** Image finale : décor, puis trait d'encre, halos et couleurs. */
export class Renderer {
  readonly webgl: WebGLRenderer
  /** Part de la définition maximale, baissée si le PC ne suit pas. */
  quality = 1
  height = 1
  private raw: WebGLRenderTarget
  private inked: WebGLRenderTarget
  private bloom = new UnrealBloomPass(new Vector2(256, 256), 0.42, 0.55, 0.9)
  private ink = new FullScreenQuad(
    new ShaderMaterial({
      vertexShader,
      uniforms: {
        image: { value: null },
        depth: { value: null },
        texel: { value: new Vector2() },
        near: { value: 1 },
        far: { value: 2 },
        width: { value: 1 },
      },
      fragmentShader: /* glsl */ `
        uniform sampler2D image, depth;
        uniform vec2 texel;
        uniform float near, far, width;
        varying vec2 vUv;
        // 1 / distance varie en ligne droite sur un plan : sa courbure ne révèle que les arêtes.
        float invDepth(vec2 o) {
          float d = texture2D(depth, vUv + o * texel * width).x;
          return (far - d * (far - near)) / (near * far);
        }
        void main() {
          vec3 color = texture2D(image, vUv).rgb;
          float c = invDepth(vec2(0));
          float h = abs(invDepth(vec2(1, 0)) + invDepth(vec2(-1, 0)) - 2.0 * c);
          float v = abs(invDepth(vec2(0, 1)) + invDepth(vec2(0, -1)) - 2.0 * c);
          float edge = smoothstep(0.0025, 0.012, max(h, v) / c);
          float away = 1.0 / c - near;
          edge *= 1.0 - smoothstep(40.0, 130.0, away) * 0.85;
          // Les blés, trop fins pour être cernés, s'annoncent par leur transparence.
          vec4 solid = vec4(
            texture2D(image, vUv + vec2(texel.x, 0.0) * width).a,
            texture2D(image, vUv - vec2(texel.x, 0.0) * width).a,
            texture2D(image, vUv + vec2(0.0, texel.y) * width).a,
            texture2D(image, vUv - vec2(0.0, texel.y) * width).a);
          float opaque = min(min(solid.x, solid.y), min(solid.z, min(solid.w, texture2D(image, vUv).a)));
          // Les lumières additives s'y cumulent au-delà de 1.
          edge *= clamp(opaque, 0.0, 1.0);
          // Le trait s'efface devant les néons, qui éclairent plus fort que l'encre.
          edge *= 1.0 - smoothstep(0.9, 1.6, max(color.r, max(color.g, color.b)));
          gl_FragColor = vec4(mix(color, vec3(0.012, 0.004, 0.03), edge * 0.82), 1.0);
        }`,
    }),
  )
  private final = new FullScreenQuad(
    new ShaderMaterial({
      vertexShader,
      uniforms: { image: { value: null }, flash: { value: 0 } },
      fragmentShader: /* glsl */ `
        uniform sampler2D image;
        uniform float flash;
        varying vec2 vUv;
        void main() {
          vec3 c = texture2D(image, vUv).rgb;
          c *= 1.0 + flash * 0.5;
          // Les lumières trop vives tirent vers le blanc au lieu de saturer.
          float peak = max(c.r, max(c.g, c.b));
          c = mix(c, vec3(peak), smoothstep(1.0, 4.0, peak) * 0.6);
          c = 1.0 - exp(-c * 1.6);
          c = mix(c, c * c * (3.0 - 2.0 * c), 0.35);
          float grey = dot(c, vec3(0.3, 0.59, 0.11));
          c = mix(vec3(grey), c, 1.18);
          c = max(c, 0.0);
          vec2 q = vUv - 0.5;
          c *= 1.0 - dot(q, q) * 0.45;
          gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), 1.0);
        }`,
    }),
  )

  constructor(canvas: HTMLCanvasElement) {
    this.webgl = new WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
    })
    this.webgl.autoClear = false
    this.raw = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      samples: 4,
      depthTexture: new DepthTexture(1, 1, UnsignedIntType),
    })
    this.inked = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false })
    this.resize()
  }

  resize() {
    const { innerWidth: w, innerHeight: h } = window
    // Au-delà de 1440 lignes, le gain ne se voit pas à distance de télé et coûte cher.
    const ratio = Math.min(window.devicePixelRatio, 1440 / h) * this.quality
    this.webgl.setPixelRatio(ratio)
    this.webgl.setSize(w, h, false)
    const size = this.webgl.getDrawingBufferSize(new Vector2())
    this.height = size.y
    this.raw.setSize(size.x, size.y)
    this.inked.setSize(size.x, size.y)
    this.bloom.setSize(size.x, size.y)
  }

  render(scene: Scene, camera: PerspectiveCamera, flash: number) {
    const gl = this.webgl
    gl.setRenderTarget(this.raw)
    gl.clear()
    gl.render(scene, camera)
    const ink = (this.ink.material as ShaderMaterial).uniforms
    ink.image.value = this.raw.texture
    ink.depth.value = this.raw.depthTexture
    ink.texel.value.set(1 / this.raw.width, 1 / this.raw.height)
    ink.width.value = Math.max(1, this.raw.height / 1000)
    ink.near.value = camera.near
    ink.far.value = camera.far
    gl.setRenderTarget(this.inked)
    this.ink.render(gl)
    this.bloom.render(gl, this.inked, this.inked, 0, false)
    const final = (this.final.material as ShaderMaterial).uniforms
    final.image.value = this.inked.texture
    final.flash.value = flash
    gl.setRenderTarget(null)
    this.final.render(gl)
  }
}
