import { HZ, type Point, type Surface } from './course.ts'
import type { Game } from './sim.ts'

// A marked deck can have one shortcut or route both formations. Read the
// requested formation on Jump, just as a simultaneous Gather + Jump works
// on a wing pad. Unmatched jumps keep their ordinary trajectory.
export type Pulse = { gather?: string; spread?: string }
export type Ride = {
  from: Point
  to: Surface
  start: number
  duration: number
  kind: 'slipstream' | 'catapult' | 'pulse'
  stream?: { id: string; side: number; lift: Surface }
  gathered?: boolean
  prism?: { other: Surface; switched?: number }
}

// The forecast and the actual jump read the same deck and formation.
export function planPulse(g: Game): Ride | undefined {
  const pad = g.course.pulses?.[g.ground]
  const id = g.gathering ? pad?.gather : pad?.spread
  if (!pad || !id) return
  const deck = (name: string) => g.course.terrain.find((s) => s.id === name)!
  const to = deck(id)
  const distance = Math.hypot(to.x - g.p.x, to.z - g.p.z, to.y - g.p.y)
  const duration = Math.max(70, Math.round(distance * (g.level === 'tesla' ? 3.6 : 5)))
  const other = g.gathering ? pad.spread : pad.gather
  return {
    from: { ...g.p },
    to,
    duration,
    start: g.tick,
    kind: 'pulse',
    gathered: g.gathering,
    prism: other ? { other: deck(other) } : undefined,
  }
}

export function canRefract(ride: Ride, tick: number) {
  return ride.prism && ride.prism.switched === undefined && (tick - ride.start) * 2 <= ride.duration
}

// Preserve position and velocity at the switch. The two targets have
// the same depth, so the warp never loses forward speed.
export function refract(g: Game, ride: Ride) {
  const p = ride.prism
  if (!p || !canRefract(ride, g.tick) || g.gathering === ride.gathered) return
  const original = ride.to
  ride.to = p.other
  ride.gathered = g.gathering
  p.other = original
  p.switched = (g.tick - ride.start) / ride.duration
  g.emit('refract')
}

// Two low tracks span the gap, with a separate socket at each end.
// Longer links rise just enough to clear the intermediate shuttles.
export function streamLength(lift: Surface, to: Surface) {
  return to.z - to.d! / 2 + 2 - (lift.z + 1.6)
}

export function streamPoint(lift: Surface, to: Surface, side: number, u: number): Point {
  const z0 = lift.z + 1.6
  const length = streamLength(lift, to)
  const long = Math.min(1, Math.max(0, (length - 9) / 5))
  const ease = u * u * (3 - 2 * u)
  const bank = Math.sin(Math.PI * u) ** 2
  const lateral = 1.85 + 1.85 * ease + bank * (1.25 + long * 2.15)
  return {
    x: lift.x + (to.x - lift.x) * ease + side * lateral,
    y: lift.y + (to.y - lift.y) * ease + 0.085 + bank * (0.16 + 1.62 * long),
    z: z0 + length * u,
  }
}

// The pack boards on the moving deck, glides along the selected
// track, then rolls off onto the checkpoint. No airborne launch.
function streamRide(ride: Ride, u: number) {
  const { lift, side } = ride.stream!
  const { from, to } = ride
  // Reserve the same amount of time to steer onto either lane, even
  // when the player starts near the front edge of the carrier.
  const approach = Math.min(0.2, 22 / ride.duration)
  // Late starts join farther down the track, never reversing the camera.
  const entry = Math.max(0, (from.z + 0.45 - (lift.z + 1.6)) / streamLength(lift, to))
  if (u >= approach && u <= 1 - approach) {
    const progress = (u - approach) / (1 - 2 * approach)
    return streamPoint(lift, to, side, entry + (1 - entry) * progress)
  }
  const boarding = u < approach
  const a = boarding ? from : streamPoint(lift, to, side, 1)
  const b = boarding ? streamPoint(lift, to, side, entry) : { x: to.x, y: to.y, z: to.z - 3 }
  const t = boarding ? u / approach : 1 - (1 - u) / approach
  const ease = t * t * (3 - 2 * t)
  return { x: a.x + (b.x - a.x) * ease, y: a.y + (b.y - a.y) * ease, z: a.z + (b.z - a.z) * t }
}

export function rideSample(ride: Ride, u: number) {
  const { from, to, kind, duration, prism } = ride
  if (ride.stream) {
    const p = streamRide(ride, u)
    const last = streamRide(ride, u - 1 / duration)
    return { p, v: { x: (p.x - last.x) * HZ, y: (p.y - last.y) * HZ, z: (p.z - last.z) * HZ } }
  }
  let x = to.x,
    y = to.y,
    vx = 0,
    vy = 0
  if (prism?.switched !== undefined) {
    // Smoothstep blends the endpoints. Its derivative supplies the extra
    // lateral and vertical velocity used by the camera during the turn.
    const remaining = 1 - prism.switched
    const a = Math.max(0, (u - prism.switched) / remaining)
    const blend = a * a * (3 - 2 * a)
    const rate = (6 * a * (1 - a)) / remaining
    const dx = to.x - prism.other.x,
      dy = to.y - prism.other.y
    x -= (1 - blend) * dx
    y -= (1 - blend) * dy
    vx = dx * u * rate
    vy = dy * u * rate
  }
  const z = to.z - (kind === 'slipstream' ? 3 : 0)
  const height = kind === 'slipstream' ? 3 : 6
  return {
    p: {
      x: from.x + (x - from.x) * u,
      y: from.y + (y - from.y) * u + 4 * u * (1 - u) * height,
      z: from.z + (z - from.z) * u,
    },
    v: {
      x: ((x - from.x + vx) * HZ) / duration,
      y: ((y - from.y + vy + 4 * height * (1 - 2 * u)) * HZ) / duration,
      z: ((z - from.z) * HZ) / duration,
    },
  }
}
