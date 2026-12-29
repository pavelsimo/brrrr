import type { Boss } from './boss.ts'

export const forms = ['Warden', 'Reflections', 'Eclipse']
export const reflectionInterval = 124
export const ringsPerPrism = [1, 2, 3] as const
export const waveOrigin = 6
export const waveWidth = 0.62
export const windup = 68
export const echoDelay = 120
const velocity = 0.186

// A wave travels farther than the furthest reachable point on the deck.
// Leave time to land and jump again between consecutive rings.
export function wave(b: Boss, index: number) {
  const age = b.phase - windup - index * echoDelay
  return { age, radius: age * velocity }
}
export function arrival(b: Boss, x: number, z: number) {
  const { radius } = wave(b, b.crossed)
  return (Math.hypot(x, z - waveOrigin) - radius - waveWidth) / velocity
}
