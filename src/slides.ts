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
  // Signed height of the raised outside rim. The other rim stays low.
  bank?: number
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
export function section(s: Slide, z: number, lane?: number): Surface {
  const u = Math.min(1, Math.max(0, (z - s.z) / (s.end - s.z - runout)))
  const eased = u * u * (3 - 2 * u)
  const x = s.x + (s.endX - s.x) * eased + s.bend * Math.sin(u * Math.PI) ** 2
  let y = s.y - s.drop * eased
  if (s.bank && lane !== undefined && u > 0 && u < 1) {
    // Match position and tangent at the entry and gold runout. The deep
    // trough is steerable all the way up to the lip on either side.
    const edge = Math.min(1, (2 * Math.abs(lane - x)) / s.width)
    const rise = (lane - x) * s.bank > 0 ? Math.abs(s.bank) : 0.64
    y += rise * edge ** 2.45 * Math.sin(Math.PI * u) ** 2
  }
  return rect(s.id, x, z, y, s.width, 0.1)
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

// Angle of the local tangent across the chute. Use the same height field
// for the tyres, the shadows, the cursor and the motion of the camera.
export function bankAngle(s: Slide, x: number, z: number) {
  if (!s.bank) return 0
  return Math.atan((section(s, z, x + 0.025).y - section(s, z, x - 0.025).y) / 0.05)
}
export function contactAngle(slides: Slide[] | undefined, x: number, y: number, z: number) {
  const s = under(slides, z, x)
  if (!s?.bank || Math.abs(section(s, z, x).y - y) > 0.15) return 0
  return bankAngle(s, x, z)
}
