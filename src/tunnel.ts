import { HZ, on, speed, type Point, type Surface } from './course.ts'
import type { Course } from './levels.ts'
import type { Game, Input } from './sim.ts'

const diagonal = Math.SQRT1_2
export const openings = {
  center: { x: 0, y: 0 },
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
export const freightHalfWidth = 3.72
const orbit = 4.65
export const packetRadius = 1.5
const burstTicks = 72
const freightStroke = [0.71, 0.28, 0.95, 0.46, 0.82]
const clockwise: Partial<Record<Opening, Opening>> = { left: 'up', up: 'right', right: 'down', down: 'left' }
type Link = 'helix' | 'freight' | 'iris' | 'orbit'
export type Gate = {
  z: number
  opening: Opening
  // An orbital switch carries its own gold port, with no pickup or Jump.
  packet: Point & { corner: Corner }
  portRadius: number
  express: boolean
  kind: Link
  index: number
  // The return port faces the incoming express trajectory. All pilots
  // share the course, so never rotate a gate in place.
  returnPort?: Gate
}
export type Tunnel = {
  name: 'NVLink'
  kind: Link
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
  // Contact on the last iris, in its local plane. Keep it fixed as the pilot banks away.
  impact?: { tick: number; x: number; y: number }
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

export function gateFor(run: TunnelRun, ahead = 0, express = run.streak > 0): Gate | undefined {
  const gate = run.tube.walls[run.next + ahead]
  return (express && gate?.returnPort) || gate
}

// Holding the outside bank rides the current up and around the coil.
// Diagonals still leave the current to intercept a packet.
export function current(distance: number) {
  const angle = 1.02 * Math.sin(Math.PI * Math.max(0, Math.min(1, (distance - 42) / 60))) ** 6
  return { x: -bank * Math.cos(angle), y: bank * Math.sin(angle) }
}

export function irisAngle(wall: Gate, z: number) {
  const sign = wall.index % 2 ? -1 : 1
  const distance = Math.max(0, wall.z - z)
  return sign * Math.min(Math.PI, distance * 0.095)
}

// Gear the machinery to the pilot's progress. The moving rim, its fixed
// intercept mark and the collision plane meet even on a boosted crossing.
export function aperture(wall: Gate, z = wall.z) {
  const { kind, index, opening } = wall
  const dir = openings[opening]
  const distance = Math.max(0, wall.z - z)
  const reach = wall.express ? orbit : bank
  const x = dir.x * reach,
    y = dir.y * reach
  const sign = index % 2 ? -1 : 1
  if (kind === 'helix' && opening === 'left') return current(42 + index * 30)
  if (kind === 'freight') {
    // Different strokes, shared beat. The three lower doors line up
    // briefly as 07 reaches each opening, then the upper pair takes over.
    const phase = (distance * 2 * Math.PI) / 27
    const stroke = freightStroke[index % freightStroke.length]
    return { x, y: y * (1 - 0.5 * stroke * (1 - Math.cos(phase))) }
  }
  if (kind === 'iris') {
    // The two middle irises pivot off axis, sweeping through the center.
    const pivot = opening === 'center' ? 1.55 * sign : 0
    const a = irisAngle(wall, z)
    return {
      x: pivot + (x - pivot) * Math.cos(a) - y * Math.sin(a),
      y: y * Math.cos(a) + (x - pivot) * Math.sin(a),
    }
  }
  return { x, y }
}

// Split a wide checkpoint in two. All distances on either side stay authored
// in the original course coordinates, including the moving landing targets.
export function withTunnel(
  c: Course,
  id: string,
  spacing: number,
  pattern: [Opening, Corner][],
  bend: Tunnel['bend'],
  kind: Link,
): Course {
  const entry = c.terrain.find((s) => s.id === id)!
  const walls = pattern.map(([opening, corner], i): Gate => {
    const z = entry.z + 42 + spacing * i
    // Packet coordinates are relative to the conduit axis at the pickup,
    // never to the destination gate, which may be on the far side of a bend.
    const express = kind === 'orbit'
    const { x, y } = openings[corner]
    const portRadius = kind === 'helix' && opening !== 'center' ? 0 : kind === 'iris' ? 1.85 : 2.25
    const packetZ = express ? z : z - (i ? spacing : 42) * 0.48
    const reach = express ? orbit : bank
    const packet = { x: x * reach, y: y * reach, z: packetZ, corner }
    const gate = { z, opening, packet, portRadius, express, kind, index: i }
    if (!express || !i) return gate
    const alternate = clockwise[opening]
    if (!alternate) throw Error('Orbital ports must be cardinal')
    return { ...gate, returnPort: { ...gate, opening: alternate } }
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
    ...(kind === 'freight'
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
      kind,
      name: 'NVLink',
      speed: kind === 'orbit' ? 30 : tunnelSpeed,
    },
    terrain: [...c.terrain.map(shift), exit],
    checkpoints: [...c.checkpoints, exit.id],
    finish: c.finish + length,
    lifts: (t) => c.lifts(t).map(shift),
    slides: c.slides?.map((s) => (s.z > entry.z ? { ...shift(s), end: s.end + length } : s)),
    rings: c.rings.map(shift),
    gates: c.gates.map(shift),
    enemies: c.enemies.map(shift),
    foes: c.foes?.map(shift),
    syncs: c.syncs?.map(shift),
    stations: c.stations?.map((s) => (s.z > entry.z ? { ...shift(s), end: s.end + length } : s)),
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
    packet: tube.kind === 'orbit' ? -1 : 0,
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
  const aim = aperture(wall)
  if (wall.express && Math.hypot(x - wall.packet.x, y - wall.packet.y) <= packetRadius) return 'gold'
  if (wall.portRadius) {
    if (wall.kind === 'freight') {
      if (Math.abs(x - aim.x) <= freightHalfWidth && Math.abs(y - aim.y) <= wall.portRadius) return 'mint'
    } else if (Math.hypot(x - aim.x, y - aim.y) <= wall.portRadius) return 'mint'
  } else if (x * aim.x + y * aim.y >= (edge + 0.6) * bank) return 'mint'
}

// A gold switch flings the pilot radially out around the mass before
// cutting back to the next switch. Keep all steering live through the arc.
export function orbitOffset(run: TunnelRun, z: number) {
  if (run.tube.kind !== 'orbit' || !run.streak) return { x: 0, y: 0 }
  const last = run.tube.walls[run.next - 1]
  const u = Math.min(1, Math.max(0, (z - last.z) / 24))
  const push = 0.66 * Math.sin(Math.PI * u) ** 2
  return { x: last.packet.x * push, y: last.packet.y * push }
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
  const wall = gateFor(run)
  // Hold a direction to bank to that side. Release to return to center.
  const diagonalInput = Math.abs(input.x ?? 0) > 0.28 && Math.abs(input.z ?? 0) > 0.28
  const reach = (wall?.express ? orbit : bank) * (diagonalInput ? diagonal : 1)
  const steer = (n = 0) => (wall && Math.abs(n) > 0.28 ? Math.sign(n) * reach : 0)
  const aim =
    wall?.kind === 'helix' && !diagonalInput && steer(input.x) < 0
      ? current(z - entry.z)
      : { x: steer(input.x), y: steer(input.z) }
  const move = (a: number, b: number) => Math.max(-22, Math.min(22, (b - a) * HZ))
  const previous = center(run.tube, g.p.z)
  const axis = center(run.tube, z)
  // Carry the current steering offset around bends, even on a reversal.
  const before = orbitOffset(run, g.p.z),
    after = orbitOffset(run, z)
  g.v.x = move(g.p.x, previous.x + aim.x + before.x) + (axis.x - previous.x + after.x - before.x) * HZ
  g.v.y =
    move(g.p.y, wall ? previous.y - 0.8 + aim.y + before.y : entry.y) +
    (axis.y - previous.y + after.y - before.y) * HZ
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
    run.impact =
      !clear && wall.kind === 'iris'
        ? { tick: g.tick, x: g.p.x - axis.x, y: g.p.y + 0.8 - axis.y }
        : undefined
    if (!clear && !g.armored) {
      run.hits++
      g.emit('crash', g.lose(4, false))
    } else if (run.impact) g.emit('shield')
    else g.emit('dodge', run.next)
  }
  if (z >= end) {
    g.tunnel = undefined
    g.p = { x: exit.x, y: exit.y, z: end }
    g.v = { x: 0, y: 0, z: speed }
    g.land(exit)
    g.emit('exit', walls.length - run.hits)
  }
}
