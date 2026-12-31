import type { Surface } from './course.ts'

// Each station gives the centre offset and the full usable width at that
// fraction of the deck. Linear spans make hard facets for prism landings.
// Curved spans use the same end tangents for the mesh and contact.
type Station = readonly [offset: number, width: number]
export type Contour = { stations: Station[]; angular: boolean }
export function shape(s: Surface, stations: Station[], angular = false) {
  if (!s.d || !s.w || stations.length < 2 || stations.some(([, w]) => w <= 0))
    throw new Error('Invalid deck contour ' + s.id)
  s.contour = { stations, angular }
}
export function spanAt(s: Surface, z: number) {
  const { stations, angular } = s.contour!
  const t = Math.max(0, Math.min(1, (z - s.z) / s.d! + 0.5)) * (stations.length - 1)
  const i = Math.min(Math.floor(t), stations.length - 2)
  const u = t - i
  function at(axis: 0 | 1) {
    const a = stations[i][axis],
      b = stations[i + 1][axis]
    if (angular) return a + (b - a) * u
    const m = (b - stations[Math.max(i - 1, 0)][axis]) * 0.5
    const n = (stations[Math.min(i + 2, stations.length - 1)][axis] - a) * 0.5
    return a + (b - a) * u * u * (3 - 2 * u) + u * (1 - u) * (m * (1 - u) - n * u)
  }
  return { x: s.x + at(0), w: at(1) }
}
