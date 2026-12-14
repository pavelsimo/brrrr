import { HZ, type Surface } from './course.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'

// A pressure switch reads the width of the whole warp. The half-speed
// branch intentionally lets you change formation without losing momentum.
export const jawGap = 2.05
export const padReach = 2.55
const patterns: Record<Level, string> = {
  hopper: 'GSG',
  volta: 'SGS',
  ampere: 'GSGS',
  blackwell: 'GSG',
  kepler: 'SGSG',
  maxwell: 'GSGS',
  pascal: 'SGSG',
  turing: 'GSGSG',
  rubin: 'SGSGS',
}
function switches(level: Level, deck: Surface, center: number) {
  const pattern = deck.id === 'mask0' ? patterns[level] : level === 'turing' ? 'SGSGS' : 'SGSG'
  return Array.from(pattern, (mode, index) => ({
    gather: mode === 'G',
    x: deck.x + Math.sign(center - deck.x) * (mode === 'G' ? 1.1 : -1.2),
    z: deck.z - 10 + (20 * index) / (pattern.length - 1),
  }))
}

export class Relay {
  deck: Surface
  gates: ReturnType<typeof switches>
  results: { tick: number; hit: boolean }[] = []
  constructor(level: Level, deck: Surface, center: number) {
    this.deck = deck
    this.gates = switches(level, deck, center)
  }
  get next() {
    return this.gates[this.results.length]
  }
  // Two clean beats open Hopper's crossover. Taking it trades the
  // shared-memory bonus for a catapult onto the adjacent mint runway.
  canCross(g: Game) {
    return (
      g.hopper &&
      g.ground === this.deck.id &&
      this.results.length === 2 &&
      this.results.every((r) => r.hit) &&
      g.tick - this.results[1].tick < HZ * 0.75
    )
  }
  aligned(tight: number, x: number) {
    if (!this.next) return false
    const off = Math.abs(x - this.next.x)
    // The tight column fits between the shoes, the outer rows touch
    // both amber switches. Use the same slot radii as the simulation.
    const wing = 3.88 * (1 - tight) + 0.49 * tight
    return this.next.gather ? off + wing <= jawGap : wing >= padReach + off
  }
  cross(g: Game, previousZ: number) {
    // Cutting across from the mint path should never trigger a missed
    // switch behind the runner. Skipping one forfeits the perfect bonus.
    while (this.next && this.next.z <= previousZ) this.results.push({ tick: -1, hit: false })
    if (
      !this.next ||
      g.p.z < this.next.z ||
      Math.abs(g.p.x - this.deck.x) > this.deck.w! / 2 + 0.28 ||
      g.p.y < this.deck.y - 0.2
    )
      return
    const hit = this.aligned(g.tight, g.p.x)
    this.results.push({ tick: g.tick, hit })
    if (hit) {
      g.emit('dodge', this.results.length)
      if (!this.next && this.results.every((r) => r.hit)) {
        g.shared = Math.max(g.shared, 4)
        g.emit('charged')
      }
    } else if (g.armored || g.clone) g.emit('shield')
    else {
      const lost = Math.min(2, g.lanes - 1)
      g.lanes -= lost
      g.emit('crash', lost)
    }
  }
}
