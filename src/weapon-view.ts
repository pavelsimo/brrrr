import * as T from 'three'
import { HZ } from './course.ts'
import { add, batch, bright, halo, hoop, world } from './geometry.ts'
import type { Game } from './sim.ts'

const flame = bright(0xff9430, 1.6)
export const spark = bright(0xffed36, 1.6)
const core = bright(0xfff6bd, 2.2)

function comet() {
  const g = new T.Group()
  for (let i = 0; i < 8; i++) {
    const radius = 0.46 - 0.05 * i
    add(
      g,
      new T.Mesh(new T.IcosahedronGeometry(radius, 1), i < 2 ? core : i < 4 ? spark : flame),
      0.09 * Math.sin(i * 3),
      0.08 * Math.cos(i * 2),
      -0.37 * i,
    )
  }
  batch(g)
  halo(g, 0xff4a0f, 4.5, 0.95)
  return g
}

// Bake each bolt along local +Z. Stretch only its length between the two hits.
function lightning() {
  const g = new T.Group()
  const axis = new T.Vector3(0, 0, 1)
  let a = new T.Vector3()
  for (let i = 1; i <= 14; i++) {
    const b =
      i === 14 ? new T.Vector3(0, 0, 14) : new T.Vector3(Math.sin(i * 2.5) * 0.41, Math.cos(i * 4) * 0.28, i)
    const delta = b.clone().sub(a)
    for (const sign of [-1, 0, 1]) {
      const strip = new T.Mesh(new T.BoxGeometry(0.06, 0.06, delta.length() + 0.045), sign ? spark : core)
      strip.position.lerpVectors(a, b, 0.5)
      strip.position.x += sign * 0.055
      strip.quaternion.setFromUnitVectors(axis, delta.clone().normalize())
      g.add(strip)
    }
    a = b
  }
  batch(g)
  halo(g, 0xffdc29, 4, 0.95, 0, 0, 14)
  return g
}

export class WeaponView {
  private ball = comet()
  private bolt = lightning()
  private burst = new T.Group()
  constructor(scene: T.Scene) {
    hoop(this.burst, flame, 1, 0.031)
    hoop(this.burst, spark, 0.88, 0.015)
    halo(this.burst, 0xff531e, 1.7, 0.65)
    scene.add(this.ball, this.burst, this.bolt)
  }
  update(game: Game, reduced: boolean) {
    const { fireball, blast, arc } = game.encounters
    this.ball.visible = !!fireball
    if (fireball) {
      const { from, target, start, impact } = fireball
      const u = (game.tick - start) / (impact - start)
      const end = world(target.p)
      end.y += 0.9
      this.ball.position.copy(world(from)).y += 1.25
      this.ball.position.lerp(end, u)
      this.ball.position.y += 3.6 * u * (1 - u)
      this.ball.lookAt(end)
    }
    const age = blast ? (game.tick - blast.tick) / (0.32 * HZ) : 1
    this.burst.visible = !reduced && age < 1
    if (blast && this.burst.visible) {
      this.burst.position.copy(world(blast.p)).y += 0.65
      const r = 2.4 * (1 - (1 - age) ** 2)
      this.burst.scale.set(r, r * (1 - age), r)
    }
    const bolt = this.bolt
    bolt.visible = !!arc && game.tick - arc.tick < HZ * 0.22
    if (!arc || !bolt.visible) return
    bolt.position.copy(world(arc.from)).y += 0.9
    const end = world(arc.to)
    end.y += 0.9
    bolt.scale.z = bolt.position.distanceTo(end) / 14
    bolt.lookAt(end)
    if (!reduced) bolt.rotateZ(0.5 * Math.sin((game.tick - arc.tick) * 0.6))
  }
}
