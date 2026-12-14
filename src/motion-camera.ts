import { MathUtils, Vector3 } from 'three'
import { railAt, type Rail } from './course.ts'

// Sight along a chord, not the instantaneous tangent. The camera cuts inside
// tight bends, leaving the rider enough room to cross the frame.
export function railShot(path: Rail['path'], s: number) {
  const end = path.at(-1)!.s
  const p = railAt(s, path)
  const behind = railAt(Math.max(0, s - 8), path)
  const ahead = railAt(Math.min(end, s + 6), path)
  const heading = Math.atan2(ahead.x - behind.x, ahead.z - behind.z)
  const from = Math.atan2(p.x - behind.x, p.z - behind.z)
  const to = Math.atan2(ahead.x - p.x, ahead.z - p.z)
  const turn = MathUtils.clamp(to - from, -1.35, 1.35)
  const slope = (ahead.y - behind.y) / 14
  const angle = MathUtils.lerp(from, heading, 0.52)
  const reach = 8.4
  return {
    offset: new Vector3(-Math.sin(angle) * reach, 4.25 - slope * 4.8, Math.cos(angle) * reach),
    weight: MathUtils.smoothstep(s, 0, 9) * MathUtils.smoothstep(end - s, 0, 12),
    turn,
  }
}
