import { HZ, on, speed, type Point, type Surface } from './course.ts'
import type { Course } from './levels.ts'
import type { Game, Input } from './sim.ts'

export const openings = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: 1 },
  down: { x: 0, y: -1 },
}
export type Opening = keyof typeof openings
export const tunnelSpeed = 24
export const radius = 6
export const edge = 1.15
export type Tunnel = {
  bend: (u: number) => { x: number; y: number }
  entry: Surface
  exit: Surface
  end: number
  walls: { z: number; opening: Opening }[]
}

// The first and last stretches stay straight for the camera handoff.
// The same centerline drives the housing, electrical fields and flight path.
export function center(tube: Tunnel, z: number) {
  const { entry, end } = tube
  const u = (z - entry.z - 14) / (end - entry.z - 34)
  const offset = u > 0 && u < 1 ? tube.bend(u) : { x: 0, y: 0 }
  return { x: entry.x + offset.x, y: entry.y + radius + offset.y }
}

// Split a wide checkpoint in two. All distances on either side stay authored
// in the original course coordinates, including the moving landing targets.
export function withTunnel(
  c: Course,
  id: string,
  spacing: number,
  pattern: Opening[],
  bend: Tunnel['bend'],
): Course {
  const entry = c.terrain.find((s) => s.id === id)!
  const walls = pattern.map((opening, i) => ({ z: entry.z + 42 + spacing * i, opening }))
  const end = walls.at(-1)!.z + 24
  const exit = { ...entry, id: 'tunnelExit', z: end + 4 }
  const length = exit.z - entry.z
  const shift = <T extends Point>(p: T): T => (p.z > entry.z ? { ...p, z: p.z + length } : p)
  const via = c.flythrough.via.map((w) => (typeof w.at === 'string' ? w : { ...w, at: shift(w.at) }))
  const landmarks = [...c.terrain, ...c.lifts(0)]
  const before = c.flythrough.via.findIndex(
    ({ at }) => (typeof at === 'string' ? landmarks.find((s) => s.id === at)! : at).z <= entry.z,
  )
  // Orbit the conduit from the side so the chase shot never faces a
  // blank strip of roofing over the entire flight section.
  via.splice(
    before,
    0,
    { at: exit.id, side: 9, height: 23, back: 10 },
    { at: { ...entry, z: entry.z + length * 0.62 }, side: 22, height: 28, back: 32 },
    { at: { ...entry, z: entry.z + 24 }, side: 13, height: 25, back: 26 },
  )
  return {
    ...c,
    tunnel: { entry, exit, walls, end, bend },
    terrain: [...c.terrain.map(shift), exit],
    checkpoints: [...c.checkpoints, exit.id],
    finish: c.finish + length,
    lifts: (t) => c.lifts(t).map(shift),
    slides: c.slides?.map((s) => (s.z > entry.z ? { ...shift(s), end: s.end + length } : s)),
    rings: c.rings.map(shift),
    gates: c.gates.map(shift),
    enemies: c.enemies.map(shift),
    powers: c.powers.map(shift),
    locks: c.locks.map(shift),
    heat: c.heat.map(shift),
    beams: c.beams?.map(shift),
    blockers: c.blockers?.map(shift),
    flythrough: {
      seconds: c.flythrough.seconds + 2,
      via,
    },
  }
}

export function enterTunnel(g: Game) {
  const tube = g.course.tunnel
  if (!tube || g.anchor.z >= tube.end) return
  const { entry } = tube
  if (g.v.z <= 0 || g.p.z < entry.z || g.p.y < entry.y - 0.1 || !on(g.p, entry)) return
  g.tunnel = { tube, next: 0, hits: 0, start: g.tick, z: g.p.z }
  g.ground = ''
  g.buffer = g.coyote = g.flight = 0
  g.tight = 1
  g.emit('tunnel')
}

// The HUD and the impact test use the same local coordinates, even on bends.
export function aligned(p: Point, axis: { x: number; y: number }, opening: Opening) {
  const dir = openings[opening]
  return (p.x - axis.x) * dir.x + (p.y - (axis.y - 0.8)) * dir.y >= edge + 0.6
}

export function fly(g: Game, input: Input) {
  const run = g.tunnel!
  const { entry, walls, end, exit } = run.tube
  const z = run.z + ((g.tick - run.start) * tunnelSpeed) / HZ
  const wall = walls[run.next]
  // Hold a direction to bank to that side. Release to return to center.
  // Axes are independent so a diagonal can clear either matching opening.
  const steer = (n = 0) => (wall && Math.abs(n) > 0.28 ? Math.sign(n) * 3.25 : 0)
  const move = (a: number, b: number) => Math.max(-22, Math.min(22, (b - a) * HZ))
  const previous = center(run.tube, g.p.z)
  const axis = center(run.tube, z)
  // Carry the current steering offset around bends, even on a reversal.
  g.v.x = move(g.p.x, previous.x + steer(input.x)) + (axis.x - previous.x) * HZ
  g.v.y = move(g.p.y, wall ? previous.y - 0.8 + steer(input.z) : entry.y) + (axis.y - previous.y) * HZ
  g.v.z = tunnelSpeed
  g.p.x += g.v.x / HZ
  g.p.y += g.v.y / HZ
  g.p.z = z
  if (wall && z >= wall.z) {
    run.next++
    if (aligned(g.p, axis, wall.opening) || g.armored || g.clone) g.emit('dodge', run.next)
    else {
      run.hits++
      const lost = Math.min(4, g.lanes - 1)
      g.lanes -= lost
      g.emit('crash', lost)
    }
  }
  if (z >= end) {
    g.tunnel = undefined
    g.p = { x: exit.x, y: exit.y, z: end }
    g.v = { x: 0, y: 0, z: speed }
    g.land(exit)
    g.emit('exit', walls.length - run.hits)
  }
}
