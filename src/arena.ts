import type { Surface } from './course.ts'
import type { courses, Level } from './levels.ts'

// Course space. The outer two units carry the rim lights and machinery.
export const arenaRadius = 16
export const deckRadius = arenaRadius + 2
export const liftHeight = 20
export const liftTicks = 96
export const liftApronDepth = 3.2

// The checkpoint collision extends onto the car until boarding triggers.
// End its visible slab at the apron, keeping the approach edge in place.
export function checkpointSlab(s: Surface, course: (typeof courses)[Level]) {
  if (s.id !== course.checkpoints.at(-1)) return s
  const { elevator } = course
  const start = s.z - s.d! / 2
  const end = elevator.z - elevator.d! / 2 - liftApronDepth
  return { ...s, z: (start + end) / 2, d: end - start }
}

export function liftTravel(age: number) {
  // Fast, high-energy 0.8s launch tube straight into active combat.
  const u = Math.max(0, Math.min(1, (age - 6) / (liftTicks - 14)))
  return u * u * (3 - 2 * u)
}

export function arenaPoint(x: number, z: number, inset = 0) {
  const r = arenaRadius - inset
  const scale = r / Math.max(r, Math.hypot(x, z))
  return { x: x * scale, z: Math.min(5, z * scale) }
}
