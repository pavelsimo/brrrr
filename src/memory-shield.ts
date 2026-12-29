import type { Point, Surface } from './course.ts'
import type { Level } from './levels.ts'

// One pickup per station. Leave the ring, lane and departure pad clear.
const placements: Record<Level, Record<string, [number, number]>> = {
  hopper: { bus: [2.75, 2.2], bank: [-2, 1.3] },
  volta: { runway: [2.85, 1.6], sync: [-2.65, -1], join2: [-2.85, 2] },
  ampere: { merge: [-3, 1], join0: [2.85, 2] },
  kepler: { bank1: [0, 2.6], bank3: [0, 0] },
  rubin: { roof: [0, 0], join0: [2.85, 2] },
  fermi: { treble: [2.85, 2], join2: [-2.85, 2] },
  maxwell: { merge: [1.6, 0.5], join2: [-2.85, 2] },
  pascal: { join0: [2.85, 2], join2: [-2.85, 2] },
  tesla: { buffer: [2.85, 2], uniform0: [0, 0] },
  turing: { join0: [2.85, 2], join2: [-2.85, 2] },
  blackwell: { sync: [2, 1], peak: [-2.7, -1.5] },
  ada: { merge: [2.7, -1.5], join2: [-2.85, 2] },
}

export const shieldReach = 1.55
export function memoryShields(level: Level, terrain: Surface[]) {
  const points = new Map<string, Point>()
  for (const [id, [x, z]] of Object.entries(placements[level])) {
    const deck = terrain.find((s) => s.id === id)!
    points.set(id, { x: deck.x + x, y: deck.y, z: deck.z + z })
  }
  return points
}
