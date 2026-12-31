import { section, under } from './slides.ts'
import { HZ, on, type Point } from './course.ts'
import type { Course } from './levels.ts'
import type { Game } from './sim.ts'

export const heatCycle = (tick: number) => (tick % (HZ * 3)) / (HZ * 3)
export const hot = (tick: number) => heatCycle(tick) > 0.69

export type Beam = Point & { width: number; phase: number }
export type Blocker = Point & { range: number; piston?: number; platform?: string }
export function blockerY(q: Blocker, g: Game) {
  if (q.piston !== undefined) return g.lifts[q.piston].y
  const s = under(g.course.slides, q.z, q.x)
  return s?.bank ? section(s, q.z, blockerX(q, g)).y : q.y
}
export const beamPhase = (q: Beam, tick: number) => ((tick + q.phase) % 300) / 300
export const live = (q: Beam, tick: number) => beamPhase(q, tick) < 0.5
export function blockerCenter(q: Blocker, g: Game) {
  if (!q.platform) return q.x
  const lift = g.lifts.find((s) => s.id === q.platform)!
  return q.x + lift.x - lift.travel!.center
}
export const blockerX = (q: Blocker, g: Game) =>
  blockerCenter(q, g) + q.range * Math.sin((g.tick / HZ) * 2.4 + q.z)

// Scale the model and its contact area together on narrow or offset decks.
function fit(course: Course, p: Point, half: number) {
  const deck = course.terrain.find((s) => s.w && s.y === p.y && on(p, s, 0))
  return deck ? Math.min(1, (deck.w! / 2 - Math.abs(p.x - deck.x)) / half) : 1
}

export class Hazards {
  shieldHit = -HZ
  shattered?: Point & { tick: number }
  tripped = new Set<Point>()
  strike(g: Game, obstacle: Point) {
    if (g.tick < g.safeUntil || this.tripped.has(obstacle)) return
    this.tripped.add(obstacle)
    if (g.armored || g.clone) {
      this.shieldHit = g.tick
      g.emit('shield')
      return
    }
    g.v.x *= 0.35
    g.v.z *= 0.35
    const lost = g.lose(4)
    g.emit('crash', lost)
  }
  locks: (Point & { scale: number; broken: boolean; impact?: { tick: number; x: number } })[]
  heat: (Point & { scale: number; last: number })[]
  constructor(course: Course) {
    this.locks = course.locks.map((p) => ({ ...p, scale: fit(course, p, 3.15), broken: false }))
    this.heat = course.heat.map((p) => ({ ...p, scale: fit(course, p, 5.67), last: -HZ * 3 }))
  }
  touch(g: Game, prevY: number) {
    const p = g.p
    for (const q of g.course.beams ?? []) {
      if (
        Math.abs(q.z - p.z) < 0.38 &&
        Math.abs(q.x - p.x) <= q.width / 2 &&
        p.y >= q.y - 0.4 &&
        p.y < q.y + 1.05 &&
        live(q, g.tick)
      )
        this.strike(g, q)
    }
    for (const q of g.course.blockers ?? []) {
      if (Math.abs(q.z - p.z) >= 0.85 || g.chase.destroyed(q.z)) continue
      const y = blockerY(q, g)
      if (Math.abs(blockerX(q, g) - p.x) < 1.3 && p.y >= y - 0.5 && p.y < y + 3.25) this.strike(g, q)
    }
    for (const q of this.locks) {
      if (
        q.broken ||
        Math.abs(q.z - p.z) > 1.23 ||
        Math.abs(q.x - p.x) > 3.15 * q.scale ||
        p.y < q.y - 0.65 ||
        p.y > q.y + 1.85
      )
        continue
      if (g.armored || g.clone || (prevY >= q.y + 1.7 && g.v.y < 0)) {
        q.broken = true
        q.impact = { tick: g.tick, x: p.x - q.x }
        g.encounters.smashed += 2
        if (g.clone) {
          this.shattered = { ...p, tick: g.tick }
          g.encounters.effect = null
        } else if (!g.armored) {
          p.y = q.y + 1.85
          g.launch(10)
        }
        g.emit('unlock')
      } else if (g.v.z > 0 && p.z <= q.z) {
        p.z = q.z - 1.23
        g.v.z = 0
      }
    }
    for (const q of this.heat) {
      if (
        g.tick < g.safeUntil ||
        !hot(g.tick) ||
        g.tick - q.last < HZ ||
        g.armored ||
        g.clone ||
        Math.abs(q.x - p.x) > 5 * q.scale ||
        Math.abs(q.z - p.z) > 0.85 ||
        p.y < q.y - 0.2 ||
        p.y > q.y + 1.15
      )
        continue
      q.last = g.tick
      g.v.z *= 0.22
      const count = g.lose(4)
      g.emit('heat', count)
    }
  }
}
