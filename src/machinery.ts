import { HZ, type Surface } from './course.ts'

// Decks that behave like the hardware they are named after.
// bank   Two halves of a memory bank take turns. A conflicting access falls through.
// cache  A cache line is evicted shortly after its first use, then refills.
// mask   Predicated execution. The deck only exists for one warp formation.
// belt   A pipeline carries everything standing on it.
export type Mech =
  | { kind: 'bank'; phase: 0 | 1 }
  | { kind: 'cache'; ice?: boolean; drum?: number }
  | { kind: 'mask'; when: 'gather' | 'spread' }
  | { kind: 'belt'; x: number; z: number }

export const beat = Math.round(0.95 * HZ)
// The two banks overlap while they swap, so every row can be crossed.
export const overlap = Math.round(0.4 * HZ)
export const fuse = Math.round(0.6 * HZ)
export const refill = Math.round(2.4 * HZ)

export const bankAge = (phase: number, tick: number) => (tick + phase * beat) % (2 * beat)
export const masked = (when: 'gather' | 'spread', tight: number) =>
  when === 'gather' ? tight < 0.5 : tight >= 0.5

export function solid(s: Surface, tick: number, tight: number, touched?: ReadonlyMap<string, number>) {
  const m = s.mech
  if (!m) return true
  if (m.kind === 'bank') return bankAge(m.phase, tick) < beat + overlap
  if (m.kind === 'mask') return !masked(m.when, tight)
  if (m.kind === 'cache') {
    const since = touched?.get(s.id)
    return since === undefined || tick - since < fuse || tick - since > refill
  }
  return true
}
