import { HZ, on, type Point, type Surface } from './course.ts'
import type { Game } from './sim.ts'

import { approach } from './landing.ts'

export type ChaseSpec = Point & {
  pursuer: keyof typeof attacks
  shots: Point[]
  approach: Surface
  start: Surface
  runway: Surface
  turnZ: number
  end: number
  speed: number
}

// The approach checkpoint breaks away with the start and runway.
export function breakaway(run: ChaseSpec, s: Surface) {
  return s === run.approach || s === run.start || s === run.runway
}

// About 1.6 seconds. Whole 27-tick crown cycles preserve Turing’s three
// target choices when an older demonstration crosses the longer runway.
export const revealTicks = 7 * 27
const head = 11
// Distances ahead of the pilot. A speed loss buys time to read the next drop.
export const fireRain = { warning: 23, descent: 16, impact: 5.5, radius: 1.65 }
export const poison = { warning: 23, descent: 19, impact: 6.5, radius: 1.88 }
export const shock = { warning: 21, descent: 17, impact: 5.75, radius: 1.55 }
export const mine = { warning: 22, descent: 18, impact: 2.4, radius: 1.65 }
export const pulse = { warning: 21, descent: 17, impact: 5.5, radius: 1.85 }
export const gravity = { warning: 22, descent: 18, impact: 6, radius: 1.5 }
export const prism = { warning: 20, descent: 16, impact: 4, radius: 1.55 }
export const attacks = {
  'Memory Wall': { ...shock, launch: 'wallBolt', land: 'wallShock' },
  Firehawk: { ...fireRain, launch: 'firefall', land: 'firestrike' },
  Stingwing: { ...poison, launch: 'spit', land: 'splat' },
  Railjaw: { ...mine, launch: 'mineDrop', land: 'mineBurst' },
  Pulseclaw: { ...pulse, launch: 'sonar', land: 'sonicBoom' },
  Nullkraken: { ...gravity, launch: 'vortex', land: 'collapse' },
  Prismfang: { ...prism, launch: 'refract', land: 'laserStrike' },
}

// The expanding front and the floor decal share a radius in course metres.
export const pulseRadius = (distance: number) =>
  pulse.radius * Math.max(0, Math.min(1, (pulse.impact - distance) / pulse.impact))

export class Chase {
  active?: ChaseSpec
  z = 0
  caught = -999
  entryZ = 0
  destroyedZ = -Infinity
  escape?: { tick: number; run: ChaseSpec }
  // Unlike the exit camera, the collapse survives jumps and checkpoint recovery.
  private done = new Map<ChaseSpec, { tick: number; front: number }>()
  remaining?: Surface[]

  destroyed(z: number) {
    if (!this.done.size) return false
    for (const run of this.done.keys())
      if (z >= run.approach.z - run.approach.d! / 2 && z < run.end) return true
    return false
  }
  collapseFront(run: ChaseSpec, tick: number) {
    const exit = this.done.get(run)
    if (exit) return exit.front + ((tick - exit.tick) * run.speed) / HZ
  }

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
    // A nearby well bends an unprotected trajectory, but can never
    // overpower steering or reach the centre of the adjacent lane.
    if (pursuer === 'Nullkraken' && !g.armored && !g.clone) {
      for (const q of shots) {
        const d = q.z - p.z
        if (d > gravity.impact || d < -gravity.radius || g.encounters.hazards.tripped.has(q)) continue
        const dx = q.x - p.x
        const pull = Math.max(0, 1 - Math.hypot(dx, d) / 3.5)
        p.x += (dx * pull * 3.6) / HZ
      }
    }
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
      const reach = pursuer === 'Pulseclaw' ? pulseRadius(distance) : radius
      if ((q.x - p.x) ** 2 + distance ** 2 < reach ** 2) g.encounters.hazards.strike(g, q)
    }
    g.after()
  }
  private begin(g: Game, run: ChaseSpec) {
    this.active = run
    for (const q of run.shots) g.encounters.hazards.tripped.delete(q)
    this.entryZ = g.p.z
    this.destroyedZ = -Infinity
    this.escape = undefined
    this.z = g.p.z - head
    g.buffer = g.coyote = g.flight = 0
    g.v.z = run.speed
    g.v.x = 0
    g.v.y = 0
    g.ground = run.start.id
    g.p.y = run.y
    g.emit('chase')
  }
  step(g: Game) {
    if (!this.active) {
      if (this.escape && (!g.ground || g.ascending || g.tick - this.escape.tick >= HZ))
        this.escape = undefined
      // Let a jump across the line land first, and a fall beside it fall.
      if (!g.ground) return
      const next = g.course.chases.find((c) => !this.done.has(c) && g.p.z >= c.z && g.p.z < c.end)
      if (!next) return
      this.begin(g, next)
    }
    const run = this.active!
    if (g.p.z >= run.end && g.ground) {
      this.escape = { tick: g.tick, run }
      this.done.set(run, { tick: g.tick, front: Math.min(this.z, run.end - 3.75) })
      this.remaining = g.terrain.filter((s) => !breakaway(run, s))
      g.loose = g.loose.filter((q) => !this.destroyed(q.z))
      this.active = undefined
      // Hand off to the checkpoint on this tick. Jumping on the first
      // free input can otherwise skip it and send a fall back to the start.
      const exit = g.course.terrain.find(
        (s) => s.z > run.end && on(g.p, s) && g.course.checkpoints.includes(s.id),
      )
      if (exit) g.land(exit)
      g.shared = 4
      g.wake(8)
      g.emit('outrun')
      return
    }
    const gap = this.gap(g)
    // A clean line keeps the intake in view. Losing speed to a
    // shutter costs about two metres of the starting lead.
    // Match the crew on the clear approach so the reveal costs no head start.
    const gain = g.p.z < run.turnZ ? 0 : 0.43 + Math.max(0, gap - head)
    this.z += (run.speed + gain) / HZ
    this.destroyedZ = this.z
    if (gap > 1.4) return
    // Always replay the full approach, even if a jump skipped part of it on entry.
    g.emit('crash')
    g.recover(0, { x: run.x, y: run.y, z: run.z, id: run.start.id })
    this.begin(g, run)
    this.caught = g.tick
  }
}
