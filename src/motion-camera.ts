import { MathUtils, Vector3, type PerspectiveCamera } from 'three'
import { railAt, type Rail } from './course.ts'
import { center, type Tunnel } from './tunnel.ts'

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

// Pull toward the outside of a bend so 07 doesn't hide the next opening.
// Limit the offset to keep the lens inside the ribs even at full steering.
export function tunnelCamera(camera: PerspectiveCamera, p: Vector3, tube: Tunnel, reduced: boolean) {
  const { entry, end } = tube
  const z = -p.z
  const blend = Math.min(MathUtils.smoothstep(z - entry.z, 0, 12), MathUtils.smoothstep(end - z, 0, 17))
  const arm = 11.2 + (reduced ? 5 * blend : 0)
  const lead = reduced ? 2 : 8
  const axis = center(tube, z)
  const back = center(tube, z - arm)
  const ahead = center(tube, z + lead)
  const turn = back.x - axis.x + ((ahead.x - axis.x) * arm) / lead
  const rise = back.y - axis.y + ((ahead.y - axis.y) * arm) / lead
  const shift = 3.2 / Math.hypot(3.8, turn, rise)
  const x = back.x - shift * turn
  const y = back.y - shift * rise
  const dx = ahead.x - x
  const dy = ahead.y - y
  camera.position.set(
    x + (reduced ? 0 : (p.x - axis.x) * 0.22),
    MathUtils.lerp(entry.y + 10.4, y + (reduced ? 0 : (p.y + 0.8 - axis.y) * 0.43), blend),
    p.z + arm,
  )
  camera.rotation.set(
    MathUtils.lerp(-0.67, Math.atan2(dy, Math.hypot(dx, arm + lead)) - 0.03, blend),
    -Math.atan2(dx, arm + lead) * blend,
    reduced ? 0 : -0.095 * Math.tanh(turn / 3) * blend,
    'YXZ',
  )
}
