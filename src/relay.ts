import { HZ, type Surface } from './course.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'

// Mint belongs to the even lanes, gold to the odd lanes. A straight
// run down the middle puts both squads within reach of their bugs.
export const reach = 1.65
export const bashRange = 3.2
const patterns: Record<Level, string> = {
  hopper: 'MGM',
  volta: 'GMG',
  ampere: 'MGMG',
  blackwell: 'MGM',
  kepler: 'GMGM',
  maxwell: 'MGMG',
  pascal: 'GMGM',
  turing: 'MGMGM',
  tesla: 'MGM',
  fermi: 'GMGM',
  ada: 'MGMGM',
  rubin: 'GMGMG',
}

function swarm(level: Level, deck: Surface, mintSide: number) {
  const pattern = deck.id === 'mask0' ? patterns[level] : level === 'turing' ? 'GMGMG' : 'GMGM'
  return Array.from(pattern, (color, index) => {
    const side = color === 'M' ? mintSide : -mintSide
    return {
      mask: color === 'M' ? 0 : 1,
      side,
      x: deck.x + side * 2.75,
      aim: deck.x + side * 1.15,
      z: deck.z - 10 + (20 * index) / (pattern.length - 1),
    }
  })
}

export class Relay {
  deck: Surface
  mintSide: number
  bugs: ReturnType<typeof swarm>
  results: { tick: number; hit: boolean; bash?: boolean }[] = []
  bashing = false
  constructor(level: Level, deck: Surface, center: number) {
    this.deck = deck
    this.mintSide = Math.sign(center - deck.x)
    this.bugs = swarm(level, deck, this.mintSide)
  }
  get next() {
    return this.bugs[this.results.length]
  }
  turbo(g: Game) {
    return !this.next && g.tick - this.results.at(-1)!.tick < HZ / 2 && this.results.every((r) => r.bash)
  }
  canCross(g: Game) {
    return (
      g.hopper &&
      g.ground === this.deck.id &&
      !this.bashing &&
      this.results.length === 2 &&
      this.results.every((r) => r.hit) &&
      g.tick - this.results[1].tick < HZ * 0.75
    )
  }
  aligned(g: Game) {
    return (
      !!this.next &&
      (g.mask === undefined || g.mask === this.next.mask) &&
      Math.abs(g.p.x - this.next.aim) <= reach
    )
  }
  canBash(g: Game) {
    return (
      !this.bashing &&
      g.ground === this.deck.id &&
      this.aligned(g) &&
      g.p.z < this.next.z &&
      this.next.z - g.p.z <= bashRange
    )
  }
  cross(g: Game, previousZ: number) {
    // Cutting across from mint skips earlier bugs without awarding a sweep.
    while (this.next && this.next.z <= previousZ) this.results.push({ tick: -1, hit: false })
    if (
      !this.next ||
      g.p.z < this.next.z ||
      Math.abs(g.p.x - this.deck.x) > this.deck.w! / 2 + 0.28 ||
      g.p.y < this.deck.y - 0.2
    )
      return
    const bash = this.bashing
    this.bashing = false
    const hit = bash || this.aligned(g)
    this.results.push({ tick: g.tick, hit, bash })
    if (hit) {
      g.emit(bash ? 'bash' : 'squash', this.results.length)
      if (bash) g.wake(2)
      if (!this.next && this.results.every((r) => r.hit)) {
        g.shared = Math.max(g.shared, 4)
        g.emit(this.turbo(g) ? 'debugged' : 'charged')
      }
    } else if (g.armored || g.clone) g.emit('shield')
    else {
      const lost = g.lose(2)
      g.emit('crash', lost)
    }
  }
}
