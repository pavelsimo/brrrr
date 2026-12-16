import { HZ } from './course.ts'

// Count in simulation ticks so a replay loses the same thread on the same frame.
export const capacity = 7 * HZ
const warning = 4 * HZ

export class Coherence {
  remaining = capacity
  private nextLoss = 0

  get stage() {
    if (this.remaining === 0) return 'empty'
    if (this.remaining <= 2 * HZ) return 'critical'
    if (this.remaining <= warning) return 'unstable'
    return 'stable'
  }

  get strain() {
    return Math.max(0, 1 - this.remaining / warning)
  }

  // Return true on the tick a follower should detach.
  step(gather: boolean) {
    if (!gather) {
      this.remaining = Math.min(capacity, this.remaining + 2)
      this.nextLoss = 0
      return false
    }
    if (this.remaining > 0) this.remaining--
    else this.nextLoss--
    if (this.remaining > 0 || this.nextLoss > 0) return false
    this.nextLoss = HZ
    return true
  }
}
