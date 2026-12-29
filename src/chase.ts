import { HZ, type Point, type Surface } from './course.ts'
import type { Game } from './sim.ts'

import { approach } from './landing.ts'

export type ChaseSpec = Point & {
  pursuer: 'Memory Wall' | 'Firehawk' | 'Stingwing'
  shots: Point[]
  start: Surface
  runway: Surface
  turnZ: number
  end: number
  speed: number
}
// About 1.6 seconds. Whole 27-tick crown cycles preserve Turing’s three
// target choices when an older demonstration crosses the longer runway.
export const revealTicks = 7 * 27
const head = 11
// Distances ahead of the pilot. A speed loss buys time to read the next drop.
export const fireRain = { warning: 23, descent: 16, impact: 5.5, radius: 1.65 }
export const poison = { warning: 23, descent: 19, impact: 6.5, radius: 1.88 }
export const shock = { warning: 21, descent: 17, impact: 5.75, radius: 1.55 }
const attacks = {
  'Memory Wall': { ...shock, launch: 'wallBolt', land: 'wallShock' },
  Firehawk: { ...fireRain, launch: 'firefall', land: 'firestrike' },
  Stingwing: { ...poison, launch: 'spit', land: 'splat' },
}

export class Chase {
  active?: ChaseSpec
  z = 0
  caught = -999
  entryZ = 0
  destroyedZ = -Infinity
  escape?: { tick: number; run: ChaseSpec }
  private done = new Set<ChaseSpec>()

  gap(g: Game) {
    return g.p.z - this.z
  }
  reset() {
    this.escape = undefined
    this.active = undefined
    this.caught = -999
    this.destroyedZ = -Infinity
  }
  drive(g: Game, steer: number) {
    const { x, speed, start, runway, shots, pursuer } = this.active!
    const { p, v } = g
    v.x = approach(v.x, steer * 13, 105 / HZ)
    v.z = approach(v.z, speed, 19 / HZ)
    // The deck before the wall is wider than the runway. Ease in from its edge.
    const edge = Math.max(4.85, Math.abs(p.x - x) - 20 / HZ)
    p.x = Math.max(x - edge, Math.min(x + edge, p.x + v.x / HZ))
    const previous = p.z
    p.z += v.z / HZ
    g.land(p.z < runway.z - runway.d! / 2 ? start : runway)
    g.encounters.hazards.touch(g, p.y)
    const { descent, impact, radius, launch, land } = attacks[pursuer]
    for (const q of shots) {
      const distance = q.z - p.z
      if (distance > descent || distance < -radius) continue
      if (q.z - previous > descent) g.events.push({ type: launch, value: 0, source: q })
      if (distance <= impact && q.z - previous > impact) g.events.push({ type: land, value: 0, source: q })
      if ((q.x - p.x) ** 2 + distance ** 2 < radius ** 2) g.encounters.hazards.strike(g, q)
    }
    g.after()
  }
  step(g: Game) {
    if (!this.active) {
      if (this.escape && (!g.ground || g.ascending || g.tick - this.escape.tick >= HZ))
        this.escape = undefined
      // Let a jump across the line land first, and a fall beside it fall.
      if (!g.ground) return
      const next = g.course.chases.find((c) => !this.done.has(c) && g.p.z >= c.z && g.p.z < c.end)
      if (!next) return
      this.active = next
      for (const q of next.shots) g.encounters.hazards.tripped.delete(q)
      this.entryZ = g.p.z
      this.destroyedZ = -Infinity
      this.escape = undefined
      this.z = g.p.z - head
      g.buffer = g.coyote = g.flight = 0
      g.v.z = next.speed
      g.v.x = 0
      g.v.y = 0
      g.ground = next.start.id
      g.p.y = next.y
      g.emit('chase')
    }
    const { end, speed, turnZ } = this.active!
    if (g.p.z >= end && g.ground) {
      this.escape = { tick: g.tick, run: this.active! }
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
    // Match the crew on the clear approach so the reveal costs no head start.
    const gain = g.p.z < turnZ ? 0 : 0.43 + Math.max(0, gap - head)
    this.z += (speed + gain) / HZ
    // A hit knocks the pursuer back. Destroyed panels must stay down.
    this.destroyedZ = Math.max(this.destroyedZ, this.z)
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
