import { HZ, on, speed, type Point, type Surface } from './course.ts'
import type { Course } from './levels.ts'
import type { Game, Input } from './sim.ts'

const diagonal = Math.SQRT1_2
export const openings = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: 1 },
  down: { x: 0, y: -1 },
  '↙': { x: -diagonal, y: -diagonal },
  '↗': { x: diagonal, y: diagonal },
  '↖': { x: -diagonal, y: diagonal },
  '↘': { x: diagonal, y: -diagonal },
}
export type Opening = keyof typeof openings
type Corner = '↖' | '↗' | '↘' | '↙'
export const tunnelSpeed = 24
export const radius = 6
export const edge = 1.15
export const bank = 3.25
export const packetRadius = 1.5
const burstTicks = 72
export type Gate = {
  z: number
  opening: Opening
  // On InfiniBand the gold target sits in the wall itself.
  packet: Point & { corner: Corner }
  portRadius: number
  express: boolean
}
export type Tunnel = {
  name: 'NVLink' | 'InfiniBand'
  speed: number
  bend: (u: number) => { x: number; y: number }
  entry: Surface
  exit: Surface
  end: number
  walls: Gate[]
}

// Keep progress per pilot. The live player, their rival and a saved run
// can all traverse the same course at different speeds.
export type TunnelRun = {
  tube: Tunnel
  next: number
  hits: number
  start: number
  z: number
  packet: number // Index of the next pickup, or -1 on a port-only route.
  loaded: boolean
  armed: boolean
  streak: number
  copies: number
  boost: number
  distance: number
  burst: number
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
  pattern: [Opening, Corner][],
  bend: Tunnel['bend'],
  kind: 'standard' | 'socket' | 'switch' = 'standard',
): Course {
  const entry = c.terrain.find((s) => s.id === id)!
  const walls = pattern.map(([opening, corner], i) => {
    const z = entry.z + 42 + spacing * i
    // Packet coordinates are relative to the conduit axis at the pickup,
    // never to the destination gate, which may be on the far side of a bend.
    const express = kind === 'switch'
    const { x, y } = openings[corner]
    const diagonal = openings[opening].x !== 0 && openings[opening].y !== 0
    const portRadius = diagonal ? 1.65 : kind === 'standard' ? 0 : 2.25
    const packetZ = express ? z : z - (i ? spacing : 42) * 0.48
    const packet = { x: x * bank, y: y * bank, z: packetZ, corner }
    return { z, opening, packet, portRadius, express }
  })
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
    // Dip below the hardlines for a view along the coolant channel.
    ...(kind === 'socket'
      ? [
          { at: { ...entry, z: entry.z + 24 }, side: 12, height: 23, back: 15 },
          { at: entry.id, side: 5, height: 8, back: 8 },
        ]
      : [{ at: { ...entry, z: entry.z + 24 }, side: 13, height: 25, back: 26 }]),
  )
  return {
    ...c,
    tunnel: {
      entry,
      exit,
      walls,
      end,
      bend,
      name: kind === 'switch' ? 'InfiniBand' : 'NVLink',
      speed: kind === 'switch' ? 30 : tunnelSpeed,
    },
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
  g.tunnel = {
    tube,
    next: 0,
    hits: 0,
    start: g.tick,
    z: g.p.z,
    packet: tube.name === 'InfiniBand' ? -1 : 0,
    loaded: false,
    armed: false,
    streak: 0,
    copies: 0,
    boost: 0,
    distance: 0,
    burst: -Infinity,
  }
  g.ground = ''
  g.buffer = g.coyote = g.flight = 0
  g.tight = 1
  g.emit('tunnel')
}

// The HUD and the impact test use the same local coordinates, even on bends.
export function passage(p: Point, axis: { x: number; y: number }, wall: Gate) {
  const x = p.x - axis.x,
    y = p.y + 0.8 - axis.y
  const dir = openings[wall.opening]
  if (wall.express && Math.hypot(x - wall.packet.x, y - wall.packet.y) <= packetRadius) return 'gold'
  if (wall.portRadius) {
    if (Math.hypot(x - dir.x * bank, y - dir.y * bank) <= wall.portRadius) return 'mint'
  } else if (x * dir.x + y * dir.y >= edge + 0.6) return 'mint'
}

export function fly(g: Game, input: Input) {
  const run = g.tunnel!
  const { entry, walls, end, exit, speed: pace } = run.tube
  // Add only the distance earned from peer copies. Unboosted runs retain
  // the exact tick of every gate and the moving platforms after the exit.
  run.boost = Math.max(0, 1 - (g.tick - run.burst) / burstTicks)
  const extra = run.boost * (12 + 2 * Math.min(3, run.streak - 1))
  run.distance += extra / HZ
  const z = run.z + ((g.tick - run.start) * pace) / HZ + run.distance
  const wall = walls[run.next]
  // Hold a direction to bank to that side. Release to return to center.
  const diagonalInput = Math.abs(input.x ?? 0) > 0.28 && Math.abs(input.z ?? 0) > 0.28
  const reach = diagonalInput ? bank * diagonal : bank
  const steer = (n = 0) => (wall && Math.abs(n) > 0.28 ? Math.sign(n) * reach : 0)
  const move = (a: number, b: number) => Math.max(-22, Math.min(22, (b - a) * HZ))
  const previous = center(run.tube, g.p.z)
  const axis = center(run.tube, z)
  // Carry the current steering offset around bends, even on a reversal.
  g.v.x = move(g.p.x, previous.x + steer(input.x)) + (axis.x - previous.x) * HZ
  g.v.y = move(g.p.y, wall ? previous.y - 0.8 + steer(input.z) : entry.y) + (axis.y - previous.y) * HZ
  g.v.z = pace + extra
  g.p.x += g.v.x / HZ
  g.p.y += g.v.y / HZ
  g.p.z = z
  if (wall && run.packet === run.next && z >= wall.packet.z) {
    run.packet++
    const dx = g.p.x - axis.x - wall.packet.x
    const dy = g.p.y + 0.8 - axis.y - wall.packet.y
    if (Math.hypot(dx, dy) < packetRadius) {
      run.loaded = true
      g.emit('pickup', run.next + 1)
    }
  }
  if (run.loaded && input.jump) run.armed = true
  if (wall && z >= wall.z) {
    run.next++
    const clear = passage(g.p, axis, wall)
    if (clear === 'gold' || (clear && run.armed)) {
      run.burst = g.tick
      run.boost = 1
      if (++run.copies === 2) g.shared = Math.max(g.shared, 4)
      g.emit('peerCopy', ++run.streak)
    } else run.streak = 0
    run.armed = run.loaded = false
    if (clear || g.armored || g.clone) g.emit('dodge', run.next)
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
