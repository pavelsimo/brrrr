import { MathUtils } from 'three'
import { courses, type Level } from './levels.ts'

// On a crossing, track the centre of the fork so a lateral cut actually
// travels across the screen. Return to the usual chase view at the exit.
const crossings: Partial<Record<Level, string>> = {
  volta: 'join0',
  kepler: 'join1',
  rubin: 'join1',
  turing: 'join6',
  pascal: 'join0',
}
const starts = new Map(
  Object.entries(crossings).map(([name, id]) => {
    const level = name as Level
    return [level, courses[level].terrain.find((s) => s.id === id)!]
  }),
)

export function routeFrame(level: Level, z: number, yaw: number) {
  const start = starts.get(level)
  if (!start) return 0
  const forward = 1 - MathUtils.smoothstep(Math.abs(yaw), 0.03, 0.8)
  const distance = z - start.z
  return forward * MathUtils.smoothstep(distance, -6, 8) * (1 - MathUtils.smoothstep(distance, 33, 49))
}
