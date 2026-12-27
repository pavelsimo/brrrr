import type { Game } from './sim.ts'

// Mastery combo counter. Shared Memory protects your Clean Chain instead of
// breaking it, and Warp Pops reward rhythmic Gather/Spread mastery.
export class Chain {
  count = 0
  best = 0
  falls = 0
  private takeoff?: number
  private furthest = -Infinity
  private popped = -Infinity

  update(game: Pick<Game, 'events' | 'p' | 'boss'>) {
    const { events, p, boss } = game
    if (!events.length) return false
    let clean = false
    let broken = false
    for (const { type } of events) {
      switch (type) {
        case 'jump':
        case 'pulse':
          this.takeoff = p.z
          break
        case 'rail':
        case 'spring':
        case 'tunnel':
        case 'glide':
        case 'warpSplit':
        case 'overclock':
        case 'launchRamp':
        case 'dome':
          this.takeoff = undefined
          break
        case 'land':
          // Only count a player jump that advances the run. No farming the
          // same jump on retries or hopping in place during a boss fight.
          if (!boss.active && this.takeoff !== undefined && p.z > this.takeoff + 2 && p.z > this.furthest) {
            clean = true
            this.furthest = p.z
          }
          this.takeoff = undefined
          break
        case 'strip':
        case 'dodge':
        case 'jet':
        case 'memoryShield':
        case 'breaker':
        case 'strike':
        case 'smash':
        case 'coalesce':
        case 'parry':
        case 'sidestep':
        case 'sync':
        case 'outrun':
          clean = true
          break
        case 'warpPop':
          // Pops count while the run moves on, not while pumping on the spot.
          if (p.z > this.popped + 2) {
            clean = true
            this.popped = p.z
          }
          break
        case 'recover':
          this.falls++
          broken = true
          break
        case 'loss':
        case 'crash':
        case 'heat':
        case 'snatch':
        case 'hit':
        case 'miss':
        case 'splitMiss':
        case 'decoy':
          broken = true
          break
      }
    }
    // Formation checks come after 'land' in the same tick.
    if (broken) {
      this.count = 0
      this.takeoff = undefined
      return false
    }
    if (clean) this.best = Math.max(this.best, ++this.count)
    return clean
  }
}
