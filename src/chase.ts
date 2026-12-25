import { HZ, type Point, type Surface } from './course.ts'
import type { Game } from './sim.ts'

import { approach } from './landing.ts'

export type ChaseSpec = Point & { start: Surface; runway: Surface; end: number; speed: number }
const head = 11

export class Chase {
  active?: ChaseSpec
  z = 0
  caught = -999
  private done = new Set<ChaseSpec>()

  gap(g: Game) {
    return g.p.z - this.z
  }
  reset() {
    if (!this.active) return
    this.active = undefined
    this.caught = -999
  }
  drive(g: Game, steer: number) {
    const { x, speed, start, runway } = this.active!
    const { p, v } = g
    v.x = approach(v.x, steer * 13, 105 / HZ)
    v.z = approach(v.z, speed, 19 / HZ)
    p.x = Math.max(x - 4.85, Math.min(x + 4.85, p.x + v.x / HZ))
    p.z += v.z / HZ
    g.land(p.z < runway.z - runway.d! / 2 ? start : runway)
    g.encounters.hazards.touch(g, p.y)
    g.after()
  }
  step(g: Game) {
    if (!this.active) {
      const next = g.course.chases.find((c) => !this.done.has(c) && g.p.z >= c.z && g.p.z < c.end)
      if (!next) return
      this.active = next
      this.z = g.p.z - head
      g.buffer = g.coyote = g.flight = 0
      g.v.z = next.speed
      g.v.x = 0
      g.v.y = 0
      g.ground = next.start.id
      g.p.y = next.y
      g.emit('chase')
    }
    const { end, speed } = this.active!
    if (g.p.z >= end && g.ground) {
      this.done.add(this.active!)
      this.active = undefined
      g.shared = 4
      g.wake(8)
      g.emit('outrun')
      return
    }
    const gap = this.gap(g)
    // A clean line keeps the intake in view. Losing speed to a
    // shutter costs about two metres of the starting lead.
    this.z += (speed + 0.43 + Math.max(0, gap - head)) / HZ
    if (gap > 1.4 || g.tick - this.caught < HZ) return
    // The first bites strip the crew. A solo pilot goes back to the checkpoint.
    if (g.lanes === 1 && !g.armored && !g.clone) {
      g.emit('crash', 0)
      g.recover()
      return
    }
    this.caught = g.tick
    this.z = g.p.z - 9
    const lost = g.armored || g.clone ? 0 : g.lose(4, false)
    g.v.z = Math.max(g.v.z, 17)
    g.emit('crash', lost)
  }
}
