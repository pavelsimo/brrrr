import type { Surface } from './course.ts'
import type { Slide } from './slides.ts'

// Outermost edge beside a piece of scenery. Reserve the entire span of long
// decks, including flared shoulders, ferry travel and unfolded bridge leaves.
export function routeEdge(
  decks: Surface[],
  slides: Slide[] | undefined,
  side: number,
  z: number,
  halfDepth: number,
  ceiling = Infinity,
) {
  let edge = 0
  for (const s of decks) {
    if (s.y > ceiling || Math.abs(s.z - z) > halfDepth + (s.full?.d ?? s.d ?? 2 * s.r) / 2) continue
    const center = side * (s.travel?.center ?? s.x) + (s.travel?.range ?? 0)
    edge = Math.max(edge, center + (s.full?.w ?? s.w ?? 2 * s.r) / 2)
    for (const [offset, width] of s.contour?.stations ?? [])
      edge = Math.max(edge, center + side * offset + width / 2)
  }
  for (const s of slides ?? []) {
    if (s.z > z + halfDepth || s.end < z - halfDepth || Math.min(s.y, s.y - s.drop) > ceiling) continue
    const bend = Math.max(side * s.x, side * s.endX) + Math.max(0, side * s.bend)
    edge = Math.max(edge, bend + s.width / 2)
  }
  return edge
}
