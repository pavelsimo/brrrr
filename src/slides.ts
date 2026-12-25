import { rect, type Surface } from './course.ts'

// Course coordinates are shared by the ribbon mesh, foot contact and pickups.
// The same flat runout defines the jump cue and the gold part of the mesh.
export const runout = 6
export const slideDrop = 5
export type Slide = {
  id: string
  x: number
  endX: number
  z: number
  end: number
  y: number
  drop: number
  width: number
  bend: number
}
export const chute = (
  id: string,
  x: number,
  endX: number,
  z: number,
  end: number,
  y: number,
  width: number,
  bend = 0,
): Slide => ({ id, x, endX, z, end, y, drop: slideDrop, width, bend })
export function section(s: Slide, z: number): Surface {
  const u = Math.min(1, Math.max(0, (z - s.z) / (s.end - s.z - runout)))
  const eased = u * u * (3 - 2 * u)
  const x = s.x + (s.endX - s.x) * eased + s.bend * Math.sin(u * Math.PI) ** 2
  return rect(s.id, x, z, s.y - s.drop * eased, s.width, 0.1)
}
export function under(slides: Slide[] | undefined, z: number, x?: number) {
  if (!slides) return
  let nearest: Slide | undefined
  for (const s of slides) {
    if (s.z > z || z > s.end) continue
    if (!nearest || (x !== undefined && Math.abs(section(s, z).x - x) < Math.abs(section(nearest, z).x - x)))
      nearest = s
  }
  return nearest
}
