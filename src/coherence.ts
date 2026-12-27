import { HZ } from './course.ts'

// Thermal Overclock / Coherence meter (120 Hz fixed-step).
// Gathering builds thermal pressure; releasing in the sweet spot fires a
// Warp Pop speed burst instead of punishing the player with silent thread loss.
export const capacity = 5 * HZ
const sweetSpotTicks = Math.round(0.75 * HZ)
const warning = Math.round(1.6 * HZ)
export const overheatCooldown = Math.round(0.65 * HZ)

export class Coherence {
  remaining = capacity
  overheat = 0
  private vent = 0

  /** 0 = cool, 1 = redline */
  get pressure() {
    return 1 - this.remaining / capacity
  }

  // The attack fills much sooner than the heat meter. A venting crew
  // must unfold before the next charge can appear.
  get charge() {
    if (this.vent || this.overheat) return 0
    return Math.min(1, (capacity - this.remaining) / sweetSpotTicks)
  }

  get chargedTicks() {
    return this.popReady ? capacity - this.remaining - sweetSpotTicks : 0
  }

  /** True when releasing Gather will trigger a Warp Pop boost. */
  get popReady() {
    return this.charge === 1 && this.remaining > 0
  }

  get stage(): 'stable' | 'hot' | 'unstable' | 'critical' | 'overheat' {
    if (this.overheat > 0) return 'overheat'
    if (this.remaining <= Math.round(0.7 * HZ)) return 'critical'
    if (this.remaining <= warning) return 'unstable'
    if (this.popReady) return 'hot'
    return 'stable'
  }

  get strain() {
    if (this.overheat > 0) return 1
    return Math.max(0, 1 - this.remaining / warning)
  }

  /**
   * Advances one tick. Returns 'overheat' on the tick thermal pressure hits redline,
   * 'pop' when releasing Gather in the sweet spot, or false otherwise.
   */
  step(gather: boolean, released = false): false | 'pop' | 'overheat' {
    if (this.overheat > 0) {
      this.overheat--
      this.remaining = Math.min(capacity, this.remaining + 4)
      return false
    }
    // A one-frame Spread may trigger one burst but cannot recharge
    // the next. Let the pack open at least halfway before rearming.
    this.vent = gather && this.vent ? 9 : Math.max(0, this.vent - 1)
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
    if (this.remaining === 0) {
      this.overheat = overheatCooldown
      return 'overheat'
    }
    return false
  }
}
