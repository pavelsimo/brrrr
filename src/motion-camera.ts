import { MathUtils, Vector3 } from 'three'
import { railAt, type Rail } from './course.ts'

// Sight along a chord, not the instantaneous tangent. The camera cuts inside
// tight bends, leaving the rider enough room to cross the frame.
export function railShot(path: Rail['path'], s: number) {
  const end = path.at(-1)!.s
  const p = railAt(s, path)
  const behind = railAt(Math.max(0, s - 6.2), path)
  const ahead = railAt(Math.min(end, s + 5), path)
  const heading = Math.atan2(ahead.x - behind.x, ahead.z - behind.z)
  const from = Math.atan2(p.x - behind.x, p.z - behind.z)
  const to = Math.atan2(ahead.x - p.x, ahead.z - p.z)
  const turn = MathUtils.clamp(to - from, -1.35, 1.35)
  const slope = (ahead.y - behind.y) / 11.2
  // The straight extension lets the low shot run out onto the landing deck.
  const exit = MathUtils.smoothstep(end - s, -1, 7)
  const angle = MathUtils.lerp(from, heading, 0.39) * exit
  const reach = 6.55
  const dive = MathUtils.smoothstep(s, 1, 10) * MathUtils.smoothstep(end - s, 2, 9)
  const lift = MathUtils.lerp(3.1 - slope * 4.65, Math.max(0.18, behind.y - p.y + 1.72), dive)
  return {
    offset: new Vector3(-Math.sin(angle) * reach, lift, Math.cos(angle) * reach),
    weight: MathUtils.smoothstep(s, 0, 6) * (1 - MathUtils.smoothstep(s, end + 1, end + 10)),
    turn: turn * exit,
  }
}

// A rail joins the deck tangentially. The suspension still loads when power
// transfers from the rail to the lift motor, then settles after one rebound.
export function railTransfer(age: number) {
  if (age < 0 || age >= 0.34) return 0
  const dip = MathUtils.smoothstep(age, 0, 0.045) * (1 - MathUtils.smoothstep(age, 0.045, 0.14))
  return dip - 0.38 * Math.sin(Math.PI * MathUtils.smoothstep(age, 0.14, 0.34))
}
