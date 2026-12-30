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
  kind: 'catapult' | 'pulse' | 'updraft' | 'downdraft'
  height?: number
  gathered?: boolean
  prism?: { other: Surface; switched?: number }
}

// The forecast and the actual jump read the same deck and formation.
export function planPulse(g: Game): Ride | undefined {
  if (g.level === 'ada' && g.ground === 'hub1') {
    // Lead the orbit by the flight time, including in the dotted preview.
    const duration = 96
    const to = g.course
      .lifts(g.tick + duration)
      .filter((s) => s.id.startsWith('orbitA'))
      .reduce((a, b) => (a.z < b.z ? a : b))
    return { from: { ...g.p }, to, duration, start: g.tick, kind: 'pulse', gathered: g.gathering }
  }
  const pad = g.course.pulses?.[g.ground]
  const id = g.gathering ? pad?.gather : pad?.spread
  // The blue wings on Ada's second prism take priority over the mint arc.
  if (!pad || !id || g.glideLaunch) return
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

export function rideSample(ride: Ride, u: number) {
  const { from, to, duration, prism } = ride
  // The roof is wider than the fan. Rise above the exact entry point.
  const vertical = ride.kind === 'updraft'
  let x = vertical ? from.x : to.x,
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
  const height = ride.height ?? 6
  const dz = vertical ? 0 : to.z - from.z
  return {
    p: {
      x: from.x + (x - from.x) * u,
      y: from.y + (y - from.y) * u + 4 * u * (1 - u) * height,
      z: from.z + dz * u,
    },
    v: {
      x: ((x - from.x + vx) * HZ) / duration,
      y: ((y - from.y + vy + 4 * height * (1 - 2 * u)) * HZ) / duration,
      z: (dz * HZ) / duration,
    },
  }
}
