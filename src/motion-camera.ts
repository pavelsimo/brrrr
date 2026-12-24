import { MathUtils, Vector3, type PerspectiveCamera } from 'three'
import { liftTicks } from './arena.ts'
import { gravity, railAt, type Point, type Rail, type Surface } from './course.ts'
import { center, type Tunnel } from './tunnel.ts'

// On the way down the motors coast. The carriage bottoms out first, then
// the jets light and the chase arm follows through. Sample on the race
// clock so hitstop holds the load instead of advancing the rebound.
export function landingMotion(age: number, impact: number, fallSpeed: number) {
  const { smoothstep } = MathUtils
  const brace = smoothstep(fallSpeed, 3, 12)
  const coast = smoothstep(fallSpeed, 0, 9)
  const planted = age >= 0 && age < 0.4
  const compression = planted ? 1 - smoothstep(age, 0.034, 0.106) : 0
  const kick = planted ? smoothstep(age, 0.04, 0.12) * (1 - smoothstep(age, 0.12, 0.32)) : 0
  const follow = planted ? smoothstep(age, 0, 0.081) * (1 - smoothstep(age, 0.1, 0.4)) : 0
  return {
    brace,
    // Let the formation catch up after the pilot has taken the load.
    trail: Math.max(brace, planted ? smoothstep(impact * 16, 3, 12) * (1 - smoothstep(age, 0.1, 0.37)) : 0),
    power: (1 - coast) * (1 - compression * Math.min(1, impact * 1.5) + kick * impact),
    follow: follow * impact,
  }
}

// Once a landing is missed, a deck can sweep between the lens and 07.
// Trim only the foreground of the shot, leaving the next ledge in view.
export function fallClearance(
  p: Vector3,
  eye: Vector3,
  forward: Vector3,
  decks: readonly Surface[],
  lanes = 32,
) {
  const rise = eye.y - p.y
  if (rise < 1) return 0
  let clearance = 0
  const depth = p.dot(forward) - eye.dot(forward)
  for (const deck of decks) {
    const gap = deck.y - p.y
    if (gap <= 0.45) continue
    // The shafts under moving machinery can extend well below the top.
    if (gap > rise && deck.id.startsWith('piston')) {
      const shaft = (-p.z - deck.z) / (eye.z - p.z)
      if (shaft > 0 && shaft < 1) {
        const side = Math.abs(MathUtils.lerp(p.x, eye.x, shaft) - deck.x)
        const cover = 1 - MathUtils.smoothstep(side, 2.2, 3.6)
        clearance = Math.max(clearance, (depth * (1 - shaft) + 2.5) * cover)
      }
    }
    if (gap > rise + 4) continue
    const u = Math.min(1, (gap - 0.45) / rise)
    const dz = Math.abs(MathUtils.lerp(p.z, eye.z, u) + deck.z)
    const half = deck.d ? deck.d / 2 : deck.r
    if (dz > half + 2.4) continue
    const dx = Math.abs(MathUtils.lerp(p.x, eye.x, u) - deck.x)
    const edge = deck.w ? Math.max(dx - deck.w / 2, dz - half) : Math.hypot(dx, dz) - deck.r
    const cover = (1 - MathUtils.smoothstep(edge, 1, 2.4)) * MathUtils.smoothstep(gap, 0.45, 1.65)
    if (!cover) continue
    // Project the far edge onto the viewing axis so the lens just clears
    // the apron, without cutting the next spring or the trailing ranks.
    const far =
      (deck.x - eye.x) * forward.x +
      (deck.y - 1.5 - eye.y) * forward.y -
      (deck.z + eye.z) * forward.z +
      Math.abs(forward.x) * (deck.w ? deck.w / 2 : deck.r) +
      Math.abs(forward.z) * half
    clearance = Math.max(clearance, far * cover)
  }
  // Four rows can stretch just over five metres behind 07 in a dive.
  const pack = 4.25 + 1.15 * MathUtils.smoothstep(lanes, 15, 28)
  return Math.max(0, Math.min(depth - pack, clearance))
}

// Ride at car speed through the shaft. Move inside the two guide columns
// before pulling back onto the opening mark of the arena camera.
export function liftShot(p: Vector3, center: { x: number; z: number }, age: number, reduced: boolean) {
  const { lerp, smoothstep } = MathUtils
  const drive = reduced ? 0 : Math.sin(Math.PI * smoothstep(age, 0, liftTicks))
  const reveal = smoothstep(age, 43, liftTicks)
  const side = p.x - center.x
  const sweep = 3.2 * drive * (1 - smoothstep(Math.abs(side), 0, 6))
  const eye = new Vector3(
    center.x + (side * (0.8 - drive * 0.45) + sweep) * (1 - reveal),
    p.y + lerp(8.7 - 5.2 * drive, 7, reveal),
    lerp(p.z + 12 - drive * 2.2, 24 - center.z, reveal),
  )
  const aim = new Vector3(
    lerp(p.x, center.x, reveal),
    p.y + lerp(1.3, 4, reveal),
    lerp(p.z - 4, -center.z - 7, reveal),
  )
  return { eye, aim }
}

// A jump can join a rail halfway through a switchback. Find the closest
// crossing of the descending arc and start turning while 07 is in the air.
export function railApproach(rails: Rail[], p: Point, v: Point, mega: boolean, lockout = 0) {
  if (!rails.length || v.z <= 0 || lockout >= 0.46) return
  const fall = gravity * 1.24
  // On rising rails a jump can reconnect just after its apex.
  const apex = Math.max(0, v.y / gravity)
  const top = p.y + v.y * apex * 0.5
  const vy = Math.min(0, v.y)
  let best = 0
  let catchAt = 0
  let link: Rail | undefined
  for (const rail of rails) {
    const path = rail.path
    if (p.z > path.at(-1)!.z || p.z + v.z * 0.46 < path[0].z) continue
    for (const q of path) {
      if (q.y > top + 1.2 || q.z < p.z - 1) continue
      const time = apex + (vy + Math.sqrt(vy * vy + 2 * fall * Math.max(0, top - q.y))) / fall
      if (time >= 0.46) continue
      const miss = Math.hypot(
        p.x + v.x * time - q.x,
        p.z + v.z * time - q.z,
        Math.max(0, q.y - top) * 2.5,
        Math.max(0, lockout - time) * v.z,
      )
      const weight = (1 - MathUtils.smoothstep(time, 0.015, 0.46)) * (1 - MathUtils.smoothstep(miss, 0.8, 3))
      if (weight > best) {
        best = weight
        catchAt = q.s
        link = rail
      }
    }
  }
  if (!link) return
  const shot = railShot(link.path, catchAt, mega)
  shot.weight *= best
  return shot
}

// Guide the eye through the bore on a shorter chord than the rider.
// Lead the bend, then climb out over the rail before the deck arrives.
export function railShot(path: Rail['path'], s: number, mega = false) {
  const end = path.at(-1)!.s
  const p = railAt(s, path)
  const behind = railAt(Math.max(0, s - 5.6), path)
  const ahead = railAt(Math.min(end, s + 6.4), path)
  const heading = Math.atan2(ahead.x - behind.x, ahead.z - behind.z)
  const from = Math.atan2(p.x - behind.x, p.z - behind.z)
  const to = Math.atan2(ahead.x - p.x, ahead.z - p.z)
  const turn = MathUtils.clamp(to - from, -1.35, 1.35)
  const exit = MathUtils.smoothstep(end - s, 0, 9)
  const angle = MathUtils.lerp(from, heading, 0.67) * exit
  const bend = MathUtils.smoothstep(Math.abs(turn), 0.15, 1.3) * exit
  // The wide arm for the enlarged chassis would sweep the outside fins.
  // Both sizes pass the apex on the same line.
  const reach = 6.95 - bend * 1.08 + (mega ? 1.5 * (1 - MathUtils.smoothstep(bend, 0, 0.74)) : 0)
  const track = railAt(Math.max(0, s - reach), path)
  const dive = MathUtils.smoothstep(s, 0, 8) * MathUtils.smoothstep(end - s, 0, 10)
  const lift = MathUtils.lerp(4.4, Math.max(0.15, track.y - p.y + (mega ? 2.85 : 2.18)), dive)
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
