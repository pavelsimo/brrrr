import { HZ, type Point } from './course.ts'
import type { Beam } from './hazards.ts'
import type { Game } from './sim.ts'

// Which intake reaches through a break in the road. Zero is a double bite.
export type Grip = { z: number; side: number }
export type ChaseSpec = Point & { end: number; speed: number; grips: Grip[]; terminal: Beam }
const head = 22

// The Memory Wall: compute outruns bandwidth, so the wall is always gaining.
// Base running speed loses ground. Clean landings and Warp Pops pull away.
export class Chase {
  active?: ChaseSpec
  z = 0
  caught = -999
  started = -999
  shortedAt = -999
  private done = new Set<ChaseSpec>()

  gap(g: Game) {
    return g.p.z - this.z
  }
  reset(g: Game) {
    if (!this.active) return
    // Falling costs time and threads already. Give back the head start.
    this.z = g.p.z - head
    this.caught = g.tick
  }
  step(g: Game) {
    if (!this.active) {
      const next = g.course.chases.find((c) => !this.done.has(c) && g.p.z >= c.z && g.p.z < c.end)
      if (!next) return
      this.active = next
      this.z = next.z - head
      this.started = g.tick
      this.shortedAt = -999
      g.emit('chase')
    }
    const { end, speed, terminal } = this.active!
    // Keep the claw release on the hit tick even when replaying at low FPS.
    if (this.shortedAt < 0 && g.encounters.hazards.tripped.has(terminal)) this.shortedAt = g.tick
    if (g.p.z >= end && g.ground) {
      this.done.add(this.active!)
      this.active = undefined
      g.shared = 4
      g.wake(8)
      g.emit('outrun')
      return
    }
    const gap = this.gap(g)
    const stagger = g.tick - this.caught < HZ ? 0.4 : 1
    this.z += ((speed + Math.max(0, Math.min(10, (gap - 17) * 0.6))) * stagger) / HZ
    if (gap > 1.4 || g.tick - this.caught < HZ) return
    // The intake bites a few threads and shoves 07 forward. It never kills.
    this.caught = g.tick
    this.z -= 9
    const lost = g.armored || g.clone ? 0 : g.lose(4, false)
    g.v.z = Math.max(g.v.z, 17)
    g.emit('crash', lost)
  }
}
