import { HZ } from './course.ts'

export const capacity = 5 * HZ
const sweetSpotTicks = Math.round(0.75 * HZ)
const warning = Math.round(1.6 * HZ)
const critical = Math.round(0.7 * HZ)

export class Coherence {
  remaining = capacity
  // Number of consecutive ticks at redline, including the first loss.
  overheat = 0
  private vent = 0

  get pressure() {
    return 1 - this.remaining / capacity
  }

  get charge() {
    if (this.vent) return 0
    return Math.min(1, (capacity - this.remaining) / sweetSpotTicks)
  }

  // A vented pack has to Spread again before it can build a new Pop.
  get ticksToPop() {
    return this.vent ? Infinity : Math.max(0, sweetSpotTicks - (capacity - this.remaining))
  }

  get chargedTicks() {
    return this.popReady ? capacity - this.remaining - sweetSpotTicks : 0
  }

  get popReady() {
    return this.charge === 1
  }

  get stage(): 'stable' | 'hot' | 'unstable' | 'critical' | 'overheat' {
    if (this.overheat) return 'overheat'
    if (this.remaining <= critical) return 'critical'
    if (this.remaining <= warning) return 'unstable'
    if (this.popReady) return 'hot'
    return 'stable'
  }

  get strain() {
    return Math.max(0, 1 - this.remaining / warning)
  }

  step(gather: boolean, released = false): false | 'pop' | 'warning' | 'overheat' {
    // A one-frame Spread cannot recycle a Pop. Allow a full charge
    // after a genuine release, or an emergency exit at the heat warning.
    this.vent = gather && this.vent ? 9 : Math.max(0, this.vent - 1)
    if (!gather) this.overheat = 0
    if (released && this.popReady) {
      this.vent = 9
      this.remaining = capacity
      return 'pop'
    }
    if (!gather) {
      this.remaining = Math.min(capacity, this.remaining + 3)
      return false
    }
    if (this.remaining > 0) this.remaining--
    if (this.remaining === warning) {
      this.vent = 0
      return 'warning'
    }
    if (this.remaining === 0 && this.overheat++ % HZ === 0) return 'overheat'
    return false
  }
}
