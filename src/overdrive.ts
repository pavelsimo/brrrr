import { levels, type Level } from './levels.ts'
import type { Game } from './sim.ts'

// A round is a checkpoint. Only choosing Next banks the fight, so Retry
// restores the same formation and cumulative time even after a victory.
export class Overdrive {
  readonly level: Level
  readonly round: number
  readonly lanes: number
  readonly ticks: number
  readonly perfect: number

  constructor(level: Level, round = 1, lanes = 32, ticks = 0, perfect = 0) {
    this.level = level
    this.round = round
    this.lanes = lanes
    this.ticks = ticks
    this.perfect = perfect
  }

  get last() {
    return this.round === levels.length
  }

  get progress() {
    return this.round + ' / ' + levels.length
  }

  get next() {
    return levels[(levels.indexOf(this.level) + 1) % levels.length]
  }

  bank(g: Game) {
    if (g.level !== this.level || !g.boss.clear) throw new Error('Unfinished Overdrive round')
    return new Overdrive(
      this.next,
      this.round + 1,
      g.lanes,
      this.ticks + g.tick,
      this.perfect + Number(g.boss.lastDamage < 0),
    )
  }
}
