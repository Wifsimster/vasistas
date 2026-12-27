import { Object3D, Vector3 } from "three"
import type { Space } from "../world/space"
import type { Input } from "./input"

const SPEED = 11
const BOOST = 2

/** La lanterne et la vitre qui la suit. */
export class Player {
  readonly position = new Vector3()
  readonly velocity = new Vector3()
  /** Centre et orientation de la vitre dans la ville. */
  readonly glass = new Object3D()
  yaw = 0
  pitch = -0.1
  /** Largeur de ville visible dans la vitre, en mètres. */
  zoom = 24
  boost = 0
  /** Vitesse de rotation de la vue, et sens du haut et du bas (1 ou -1). */
  turn = 1
  tilt = 1
  private wantedZoom = 24
  private distance = 9
  private anchor = new Vector3()

  constructor(private space: Space) {
    this.glass.rotation.order = "YXZ"
    this.reset()
  }

  enter(space: Space) {
    this.space = space
    this.reset()
  }

  reset() {
    const { x, y, z } = this.space.start
    this.position.set(x, y, z)
    this.anchor.copy(this.position)
    this.velocity.set(0, 0, 0)
    this.yaw = 0
    this.pitch = -0.1
  }

  /** Saute à un endroit de la ville. */
  warp(at: [number, number, number], yaw: number, pitch: number, zoom: number) {
    this.position.set(...at)
    this.anchor.copy(this.position)
    this.velocity.set(0, 0, 0)
    this.yaw = yaw
    this.pitch = pitch
    this.zoom = this.wantedZoom = zoom
    this.distance = zoom * 0.34
  }

  steer(input: Input, dt: number) {
    const [mx, my] = input.move
    this.yaw -= input.look[0] * 1.9 * this.turn * dt
    const lift = input.look[1] * 1.1 * this.turn * this.tilt
    this.pitch = Math.min(Math.max(this.pitch - lift * dt, -0.75), 0.4)
    this.boost += ((input.down("a") ? 1 : 0) - this.boost) * Math.min(dt * 6, 1)
    const speed = SPEED * (1 + this.boost * (BOOST - 1))
    const sin = Math.sin(this.yaw)
    const cos = Math.cos(this.yaw)
    const target = new Vector3(mx * cos + my * sin, 0, my * cos - mx * sin).multiplyScalar(speed)
    target.y = Math.min(Math.max(input.lift, -1), 1) * speed * 0.75
    this.velocity.lerp(target, 1 - Math.exp(-dt * 5))
    // Par petits pas : à pleine vitesse, on ne traverse pas un mur.
    const steps = Math.ceil((this.velocity.length() * dt) / 0.4) || 1
    for (let i = 0; i < steps; i++) {
      this.position.addScaledVector(this.velocity, dt / steps)
      this.space.collide(this.position)
    }
    const zoom = Number(input.down("lb")) - Number(input.down("rb"))
    this.wantedZoom = Math.min(Math.max(this.wantedZoom * (1 + zoom * dt * 0.9), 12), 60)
  }

  /** Vitesse dans le repère du héros ; 1 = allure normale. */
  pace() {
    const { x, y, z } = this.velocity
    const sin = Math.sin(this.yaw)
    const cos = Math.cos(this.yaw)
    return {
      side: (x * cos - z * sin) / SPEED,
      forward: (-x * sin - z * cos) / SPEED,
      lift: y / SPEED,
    }
  }

  /** Place la vitre derrière la lanterne, plus près s'il y a un mur entre les deux. */
  follow(dt: number, height: number) {
    this.zoom += (this.wantedZoom - this.zoom) * Math.min(dt * 6, 1)
    this.anchor.lerp(this.position, 1 - Math.exp(-dt * 9))
    this.glass.rotation.set(this.pitch, this.yaw, 0)
    const back = new Vector3(0, 0, 1).applyEuler(this.glass.rotation)
    const up = new Vector3(0, 1, 0).applyEuler(this.glass.rotation)
    const base = this.anchor.clone().addScaledVector(up, height * 0.14)
    const wanted = this.zoom * 0.34
    const free = this.space.clearance(base, base.clone().addScaledVector(back, wanted)) * wanted
    const target = Math.max(free, 1.2)
    // On se rapproche tout de suite, on recule en douceur.
    this.distance =
      target < this.distance
        ? target
        : this.distance + (target - this.distance) * Math.min(dt * 2.5, 1)
    this.glass.position.copy(base).addScaledVector(back, this.distance)
    // La vitre est posée au sol : plus bas, on verrait dessous.
    const { x, z } = this.glass.position
    this.glass.position.y = Math.max(this.glass.position.y, this.space.ground(x, z) + height * 0.5)
    this.glass.updateMatrixWorld()
  }
}
