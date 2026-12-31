import { spanAt } from './contours.ts'
import { dist, type Point, type Surface } from './course.ts'
import type { Game } from './sim.ts'

export function dockRadius(s: Surface) {
  return Math.min(3, s.w ? Math.min(s.w, s.d!) / 2 - 0.28 : s.r - 0.25)
}

// Docking uses the whole landing. If its centre already carries a launch
// or pickup, signal the race and recharge at the edges instead.
export function dockLights(g: Game, s: Surface) {
  const launcher = g.course.pulses?.[s.id] || g.paths.some((path) => path.from === s)
  const pickup = (q: Point) => Math.abs(q.y - s.y) < 2 && dist(q, s) < dockRadius(s) + 0.7
  if (!launcher && !g.course.rings.some(pickup)) return
  if (s.contour) {
    const z = s.d! / 2 - 1.2
    const row = spanAt(s, s.z - z)
    const half = row.w / 2 - Math.abs(row.x - s.x)
    const scale = Math.min(1, half / 3)
    return { x: half - 1.6 * scale, z, scale }
  }
  return s.w
    ? { x: s.w / 2 - 1.9, z: s.d! / 2 - 1.2, scale: 1 }
    : { x: s.r * 0.7, z: s.r * 0.25, scale: s.r * 0.18 }
}
