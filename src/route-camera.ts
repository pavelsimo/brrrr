import { spanAt } from './contours.ts'
import { gravity } from './course.ts'
import type { Game } from './sim.ts'
import { MathUtils } from 'three'
import { courses, type Level } from './levels.ts'

// On a crossing, track the centre of the fork so a lateral cut actually
// travels across the screen. Return to the usual chase view at the exit.
const crossings: Partial<Record<Level, string>> = {
  volta: 'join0',
  kepler: 'join1',
  rubin: 'join1',
  turing: 'join1',
  pascal: 'join0',
}
const starts = new Map(
  Object.entries(crossings).map(([name, id]) => {
    const level = name as Level
    return [level, courses[level].terrain.find((s) => s.id === id)]
  }),
)

export function routeFrame(level: Level, z: number, yaw: number) {
  const start = starts.get(level)
  if (!start) return 0
  const forward = 1 - MathUtils.smoothstep(Math.abs(yaw), 0.03, 0.8)
  const distance = z - start.z
  return forward * MathUtils.smoothstep(distance, -6, 8) * (1 - MathUtils.smoothstep(distance, 33, 49))
}

// A roof can be behind 07 but still between the lens and the pack. Ease
// under it before the leading edge and keep the arm low until the rear
// ranks emerge. Use live lift positions, including any horizontal stroke.
export function roofFrame(g: Game, eyeY = -Infinity) {
  const { p } = g
  let clearance = Infinity
  let rim = -Infinity
  for (const decks of [g.terrain, g.lifts]) {
    for (const s of decks) {
      if (!s.overpass) continue
      const gap = s.y - p.y
      if (gap < 1 || gap > 15) continue
      const dz = s.z - p.z
      const half = s.d ? s.d / 2 : s.r
      if (dz > half + 9 || dz < -half - 22) continue
      // An arc aimed at the upper surface needs the high view over its lip.
      if (g.v.y > 4 && dz > half && p.y + g.v.y ** 2 / (2 * gravity) > s.y) continue
      const row = s.contour ? spanAt(s, MathUtils.clamp(p.z, s.z - half, s.z + half)) : s
      const side = Math.abs(p.x - row.x) - (row.w ? row.w / 2 : s.r)
      const fade = Math.max(
        MathUtils.smoothstep(side, 1, 5),
        MathUtils.smoothstep(dz - half, 0, 9),
        MathUtils.smoothstep(-dz - half, 15, 22),
      )
      // A drop from the top is the opposite of a run underneath. Keep
      // the lens on its side of the slab until the chase arm clears it.
      if (dz < -half && eyeY > s.y) {
        rim = Math.max(rim, s.y + 2.4 - 15 * fade)
        continue
      }
      if (fade < 1) clearance = Math.min(clearance, MathUtils.lerp(gap, 16, fade))
    }
  }
  return { clearance, rim }
}
