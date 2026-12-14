import type { Surface } from './course.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'

// A pressure switch reads the width of the whole warp. The half-speed
// branch intentionally lets you change formation without losing momentum.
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
export function switches(level: Level, deck: Surface) {
  const pattern = deck.id === 'mask0' ? patterns[level] : level === 'turing' ? 'SGSGS' : 'SGSG'
  return Array.from(pattern, (mode, index) => ({
    gather: mode === 'G',
    z: deck.z - 10 + (20 * index) / (pattern.length - 1),
  }))
}

export class Relay {
  deck: Surface
  gates: ReturnType<typeof switches>
  results: { tick: number; hit: boolean }[] = []
  constructor(level: Level, deck: Surface) {
    this.deck = deck
    this.gates = switches(level, deck)
  }
  get next() {
    return this.gates[this.results.length]
  }
  aligned(tight: number) {
    return this.next && (this.next.gather ? tight >= 0.7 : tight <= 0.3)
  }
  cross(g: Game) {
    if (
      !this.next ||
      g.p.z < this.next.z ||
      Math.abs(g.p.x - this.deck.x) > this.deck.w! / 2 + 0.28 ||
      g.p.y < this.deck.y - 0.2
    )
      return
    const hit = this.aligned(g.tight)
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
