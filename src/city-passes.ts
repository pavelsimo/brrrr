import { HZ } from './course.ts'
import type { Game } from './sim.ts'

// Departure lines in course metres. The clock keeps running if the rider brakes.
// Hold the departure on the individual run, shared by spatial audio and scenery.
export const passages = {
  tesla: { start: 85, duration: 1.65, lower: 1.5, file: 'tesla' },
  ampere: { start: 9, duration: 3.0, lower: 4.7, file: 'ampere' },
  kepler: { start: 111, duration: 4, lower: 2.7, file: 'whale' },
  maxwell: { start: 20, duration: 5.2, lower: 0, file: 'maxwell' },
  turing: { start: 68, duration: 2.6, lower: 0.83, file: 'turing' },
}
export type PassCity = keyof typeof passages
export function hasPass(level: Game['level']): level is PassCity {
  return level in passages
}
const runs = new WeakMap<Game, { start: number; last: number }>()
export function passTime(g: Game, reduced: boolean) {
  if (!hasPass(g.level)) return
  const spec = passages[g.level]
  let run = runs.get(g)
  if (run && g.tick < run.last) {
    runs.delete(g)
    run = undefined
  }
  if (!run) {
    if (!g.tick || g.p.z < spec.start) return
    run = { start: reduced || g.p.z > spec.start + 5 ? -Infinity : g.tick, last: g.tick }
    runs.set(g, run)
  }
  run.last = g.tick
  if (reduced) run.start = -Infinity
  const phase = (g.tick - run.start) / (spec.duration * HZ)
  if (phase <= 1) return phase
}
